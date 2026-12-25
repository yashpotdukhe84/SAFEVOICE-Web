import { DatabaseSync } from 'node:sqlite';
import pg from 'pg';
import fs from 'node:fs';
import path from 'node:path';
export async function database(url=process.env.DATABASE_URL, file=process.env.SQLITE_FILE || 'data/safevoice.sqlite') {
  let exec, get, close;
  if (url) {
    const pool = new pg.Pool({connectionString:url, max:4});
    const convert = sql => {let i=0;return sql.replace(/\?/g,()=>'$'+(++i))};
    exec=async(sql,...args)=>pool.query(convert(sql),args);
    get=async(sql,...args)=>(await exec(sql,...args)).rows[0];
    close=()=>pool.end();
  } else {
    if(file!==':memory:') fs.mkdirSync(path.dirname(file),{recursive:true});
    const db=new DatabaseSync(file);
    db.exec('PRAGMA foreign_keys = ON;');
    exec=async(sql,...args)=>db.prepare(sql).run(...args);
    get=async(sql,...args)=>db.prepare(sql).get(...args);
    close=()=>db.close();
  }
  await exec('CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,password TEXT,name TEXT NOT NULL,provider TEXT,subject TEXT,UNIQUE(provider,subject))');
  await exec('CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,expiry BIGINT NOT NULL)');
  return {exec,get,close,persistent:Boolean(url)};
}
