import bcrypt from 'bcryptjs';
import {randomBytes,createHash,timingSafeEqual} from 'node:crypto';
export const token=()=>randomBytes(32).toString('base64url');
export const hash=s=>createHash('sha256').update(s).digest('hex');
export const safeEqual=(a,b)=>typeof a==='string'&&typeof b==='string'&&Buffer.byteLength(a)===Buffer.byteLength(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
export const validEmail=e=>typeof e==='string'&&e.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
export const validPassword=p=>typeof p==='string'&&p.length>=12&&Buffer.byteLength(p,'utf8')<=72;
export async function hashPassword(p){if(!validPassword(p))throw new Error('Use 12 or more characters, up to 72 UTF-8 bytes.');return bcrypt.hash(p,12)}
export const checkPassword=(p,digest)=>bcrypt.compare(p,digest);
export const normalizedEmail=e=>e.trim().toLowerCase();
export const publicUser=u=>({id:u.id,name:u.name,email:u.email,provider:u.provider||'password'});
