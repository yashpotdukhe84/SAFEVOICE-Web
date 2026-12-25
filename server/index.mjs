import express from 'express';
import helmet from 'helmet';
import {rateLimit} from 'express-rate-limit';
import {OAuth2Client} from 'google-auth-library';
import {randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {database} from './db.mjs';
import {token,hash,safeEqual,validEmail,validPassword,hashPassword,checkPassword,normalizedEmail,publicUser} from './auth.mjs';

const db=await database();
const app=express(), port=Number(process.env.PORT||3000);
const origin=(process.env.APP_ORIGIN || (process.env.RENDER_EXTERNAL_URL || 'http://localhost:'+port)).replace(/\/$/,'');
const secure=origin.startsWith('https://');
const dist=fileURLToPath(new URL('../dist/',import.meta.url));
const oauth={
 google:{id:process.env.GOOGLE_CLIENT_ID,secret:process.env.GOOGLE_CLIENT_SECRET}
};
const enabled=p=>Boolean(oauth[p]?.id&&oauth[p]?.secret);
const cookieName=secure?'__Host-sv_session':'sv_session';
const stateName=secure?'__Host-sv_oauth':'sv_oauth';
const cookieOpts={httpOnly:true,secure,sameSite:'lax',path:'/'};
const parseCookies=req=>Object.fromEntries((req.headers.cookie||'').split(';').map(s=>s.trim().split('=')).filter(a=>a.length===2));
const authError=(res,status=401,msg='Sign in to continue.')=>res.status(status).json({error:msg});
const dummyHash=await hashPassword(token());
app.set('trust proxy',1);
app.disable('x-powered-by');
app.use(helmet({contentSecurityPolicy:{directives:{defaultSrc:["'self'"],scriptSrc:["'self'"],styleSrc:["'self'"],imgSrc:["'self'",'data:'],connectSrc:["'self'"],objectSrc:["'none'"],frameAncestors:["'none'"],upgradeInsecureRequests:secure?[]:null}},crossOriginEmbedderPolicy:false}));
app.use((_req,res,next)=>{res.set('Permissions-Policy','microphone=(self), geolocation=(self), camera=()');next()});
app.use(express.json({limit:'12kb'}));
app.use('/api',(_req,res,next)=>{res.set('Cache-Control','no-store');next()});
app.use('/auth',(_req,res,next)=>{res.set('Cache-Control','no-store');next()});
app.use((req,res,next)=>{
 if(!['GET','HEAD','OPTIONS'].includes(req.method)){
  if(req.get('origin')!==origin && !(process.env.NODE_ENV!=='production'&&req.get('origin')==='http://localhost:5173'))return authError(res,403,'Invalid request origin.');
  if(!req.is('application/json'))return authError(res,415,'Expected JSON request.');
 }
 next();
});
const authLimit=rateLimit({windowMs:15*60*1000,limit:20,standardHeaders:'draft-8',legacyHeaders:false,message:{error:'Too many attempts. Try again later.'}});
const sessionUser=async req=>{
 const raw=parseCookies(req)[cookieName];
 if(!raw||raw.length>100)return null;
 return db.get('SELECT u.* FROM users u JOIN sessions s ON s.user_id=u.id WHERE s.hash=? AND s.expiry>?',hash(raw),Date.now());
};
async function newSession(req,res,id){
 const old=parseCookies(req)[cookieName];
 if(old)await db.exec('DELETE FROM sessions WHERE hash=?',hash(old));
 await db.exec('DELETE FROM sessions WHERE expiry<=?',Date.now());
 const value=token();await db.exec('INSERT INTO sessions(hash,user_id,expiry) VALUES(?,?,?)',hash(value),id,Date.now()+7*864e5);
 res.cookie(cookieName,value,{...cookieOpts,maxAge:7*864e5});
}
app.get('/api/health',(_req,res)=>res.json({status:'UP',service:'safevoice-web'}));
app.get('/api/config',(_req,res)=>res.json({google:enabled('google'),persistent:db.persistent}));
app.get('/api/me',async(req,res)=>{let u=await sessionUser(req);res.json({user:u?publicUser(u):null})});
app.post('/api/register',authLimit,async(req,res)=>{
 const {name,email,password}=req.body||{};
 if(typeof name!=='string'||!name.trim()||name.trim().length>80||!validEmail(email)||!validPassword(password))return authError(res,400,'Enter a name, valid email and a password of at least 12 characters (max 72 bytes).');
 const u={id:randomUUID(),name:name.trim(),email:normalizedEmail(email),password:await hashPassword(password)};
 try{await db.exec('INSERT INTO users (id,email,password,name) VALUES (?,?,?,?)',u.id,u.email,u.password,u.name)}catch(e){if(/unique|duplicate/i.test(e.message))return authError(res,409,'An account with that email already exists.');throw e}
 await newSession(req,res,u.id);res.status(201).json({user:publicUser(u)});
});
app.post('/api/login',authLimit,async(req,res)=>{
 const {email,password}=req.body||{};
 if(!validEmail(email)||!validPassword(password))return authError(res,400,'Check your email and password.');
 const u=await db.get('SELECT * FROM users WHERE email=?',normalizedEmail(email));
 const ok=await checkPassword(password,u?.password||dummyHash);
 if(!u?.password||!ok)return authError(res,401,'Invalid email or password.');
 await newSession(req,res,u.id);res.json({user:publicUser(u)});
});
app.post('/api/logout',async(req,res)=>{
 const raw=parseCookies(req)[cookieName];if(raw)await db.exec('DELETE FROM sessions WHERE hash=?',hash(raw));
 res.clearCookie(cookieName,cookieOpts).json({ok:true});
});
app.get('/auth/:provider',authLimit,(req,res)=>{
 const p=req.params.provider;if(!enabled(p))return res.redirect('/?error=oauth_unconfigured');
 const state=token(),nonce=token(),verifier=token();
 const challenge=Buffer.from(hash(verifier),'hex').toString('base64url');
 // Store state and PKCE verifier server-side, bound to an HttpOnly browser cookie.
 oauthState.set(state,{provider:p,nonce,verifier,expires:Date.now()+600000});
 res.cookie(stateName,state,{...cookieOpts,maxAge:600000});
 const callback=origin+'/auth/'+p+'/callback';
 const endpoint='https://accounts.google.com/o/oauth2/v2/auth';
 const params=new URLSearchParams({client_id:oauth[p].id,redirect_uri:callback,response_type:'code',scope:'openid email profile',state,code_challenge:challenge,code_challenge_method:'S256'});
 params.set('nonce',nonce);
 res.redirect(endpoint+'?'+params);
});
const oauthState=new Map();
setInterval(()=>{for(const [k,v] of oauthState)if(v.expires<Date.now())oauthState.delete(k)},60000).unref();
app.get('/auth/:provider/callback',authLimit,async(req,res)=>{
 const p=req.params.provider,{code,state}=req.query, saved=oauthState.get(state);
 res.clearCookie(stateName,cookieOpts);
 if(!enabled(p)||typeof code!=='string'||!saved||saved.provider!==p||saved.expires<Date.now()||!safeEqual(state,parseCookies(req)[stateName]))return res.redirect('/?error=oauth_invalid');
 oauthState.delete(state);
 try{
  const callback=origin+'/auth/'+p+'/callback';
  const body=new URLSearchParams({client_id:oauth[p].id,client_secret:oauth[p].secret,code,redirect_uri:callback,grant_type:'authorization_code',code_verifier:saved.verifier});
  const reply=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded',Accept:'application/json'},body,signal:AbortSignal.timeout(10000)});
  const result=await reply.json();if(!reply.ok||result.error)throw Error('Token exchange failed');
  let email,name,subject;
  const client=new OAuth2Client(oauth[p].id);
  const ticket=await client.verifyIdToken({idToken:result.id_token,audience:oauth[p].id});const info=ticket.getPayload();
  if(!info?.email_verified||!safeEqual(info.nonce,saved.nonce))throw Error('Google identity validation failed');
  ({email,name,sub:subject}=info);
  if(!validEmail(email)||!subject)throw Error('Verified email unavailable');
  email=normalizedEmail(email);
  let u=await db.get('SELECT * FROM users WHERE provider=? AND subject=?',p,subject);
  if(!u){
   if(await db.get('SELECT id FROM users WHERE email=?',email))return res.redirect('/?error=account_exists');
   u={id:randomUUID(),email,name:String(name||email.split('@')[0]).slice(0,80),provider:p,subject};
   await db.exec('INSERT INTO users(id,email,name,provider,subject) VALUES(?,?,?,?,?)',u.id,u.email,u.name,p,subject);
  }
  await newSession(req,res,u.id);res.redirect('/');
 }catch(e){console.error('OAuth callback failed',e.name);res.redirect('/?error=oauth_failed')}
});
app.use(express.static(dist,{index:false,maxAge:0}));
app.get('/',(_req,res)=>res.sendFile(path.join(dist,'index.html')));
app.use((err,_req,res,_next)=>{console.error(err.name);res.status(500).json({error:'Something went wrong.'})});
app.listen(port,'0.0.0.0',()=>console.log('SafeVoice listening on '+port));
