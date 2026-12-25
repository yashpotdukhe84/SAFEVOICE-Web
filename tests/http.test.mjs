import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
test('HTTP auth registration, cookie session, login, logout and origin checks',async()=>{
 const port=19409,origin='http://localhost:'+port;
 const child=spawn(process.execPath,['server/index.mjs'],{env:{...process.env,PORT:String(port),APP_ORIGIN:origin,SQLITE_FILE:':memory:',DATABASE_URL:'',NODE_ENV:'production',GOOGLE_CLIENT_ID:'',GOOGLE_CLIENT_SECRET:''},stdio:'ignore'});
 try{
  for(let i=0;i<50;i++){try{if((await fetch(origin+'/api/health')).ok)break}catch{}await new Promise(r=>setTimeout(r,100))}
  const health=await fetch(origin+'/api/health');assert.equal(health.status,200);assert.match(health.headers.get('permissions-policy'),/microphone=\(self\)/);
  const post=(url,body,cookie='',o=origin)=>fetch(origin+url,{method:'POST',headers:{Origin:o,'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify(body)});
  let r=await post('/api/register',{name:'Test',email:'test@example.com',password:'strong-test-password'});assert.equal(r.status,201);const cookie=r.headers.get('set-cookie').split(';')[0];assert.match(r.headers.get('set-cookie'),/HttpOnly/i);assert.equal((await r.json()).user.email,'test@example.com');
  r=await fetch(origin+'/api/me',{headers:{Cookie:cookie}});assert.equal((await r.json()).user.name,'Test');
  assert.equal((await post('/api/register',{name:'Test',email:'test@example.com',password:'strong-test-password'})).status,409);
  assert.equal((await post('/api/login',{email:'test@example.com',password:'wrong-test-password'})).status,401);
  assert.equal((await post('/api/logout',{},cookie,'https://example.org')).status,403);
  assert.equal((await post('/api/logout',{},cookie)).status,200);
  r=await fetch(origin+'/api/me',{headers:{Cookie:cookie}});assert.equal((await r.json()).user,null);
  assert.equal((await post('/api/login',{email:'test@example.com',password:'strong-test-password'})).status,200);
  r=await fetch(origin+'/auth/google',{redirect:'manual'});assert.equal(r.status,302);assert.match(r.headers.get('location'),/oauth_unconfigured/);
 }finally{child.kill();await once(child,'exit')}
});
