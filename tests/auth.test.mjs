import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validEmail,validPassword,hashPassword,checkPassword,hash,token,safeEqual} from '../server/auth.mjs';
import {database} from '../server/db.mjs';
test('email validation',()=>{assert.equal(validEmail('test@example.com'),true);assert.equal(validEmail('test@'),false)});
test('BCrypt limits and verification',async()=>{assert.equal(validPassword('short'),false);assert.equal(validPassword('é'.repeat(37)),false);const p='valid-test-password';const h=await hashPassword(p);assert.match(h,/^\$2[aby]\$12\$/);assert.notEqual(h,p);assert.equal(await checkPassword(p,h),true);assert.equal(await checkPassword('wrong-password',h),false)});
test('session token and comparison',()=>{assert.notEqual(token(),token());assert.equal(hash('a').length,64);assert.equal(safeEqual('abc','abc'),true);assert.equal(safeEqual('abc','abd'),false);assert.equal(safeEqual('a','é'),false)});
test('unique accounts and hashed sessions',async()=>{const db=await database(undefined,':memory:');try{await db.exec('INSERT INTO users(id,email,name) VALUES(?,?,?)','x','x@example.com','Test');await assert.rejects(db.exec('INSERT INTO users(id,email,name) VALUES(?,?,?)','y','x@example.com','Duplicate'));const raw=token();await db.exec('INSERT INTO sessions(hash,user_id,expiry) VALUES(?,?,?)',hash(raw),'x',Date.now()+5000);assert.equal((await db.get('SELECT user_id FROM sessions WHERE hash=?',hash(raw))).user_id,'x');assert.equal(await db.get('SELECT user_id FROM sessions WHERE hash=?',raw),undefined)}finally{await db.close()}});
