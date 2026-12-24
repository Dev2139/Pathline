import { mongo } from 'mongoose';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

export const source = 'pathline_dev';
const {BSON,MongoClient}=mongo;
export const hash = data=>createHash('sha256').update(data).digest('hex');
const root=()=>join(process.env.LOCALAPPDATA,'Pathline','backups');
export function local(port=27017){
  assert(Number.isInteger(port)&&port>0&&port<65536);
  return new MongoClient('mongodb://127.0.0.1:'+port+'/?directConnection=true',{serverSelectionTimeoutMS:4000});
}

// Only the Windows user creating the snapshot can unlock it. No secrets in argv.
function protect(bytes,operation){
  assert(process.platform==='win32');
  assert(['Protect','Unprotect'].includes(operation));
  const result=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',
    '$ErrorActionPreference="Stop"; Add-Type -AssemblyName System.Security; $b=[Convert]::FromBase64String([Console]::In.ReadToEnd()); [Console]::Write([Convert]::ToBase64String([Security.Cryptography.ProtectedData]::'+operation+'($b,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser)))'
  ],{input:bytes.toString('base64'),windowsHide:true,maxBuffer:64*1024*1024});
  assert(result.status===0 && result.stdout.length,'Windows data protection unavailable');
  return Buffer.from(result.stdout.toString(),'base64');
}

export async function capture(db){
  const collections=await db.listCollections().toArray();
  const snapshot=[];
  for(const {name,options,type} of collections.sort((a,b)=>a.name.localeCompare(b.name))){
    assert(type==='collection'&&!options.capped&&!options.timeseries,'Unsupported collection type');
    const c=db.collection(name);
    const indexes=(await c.indexes()).map(({v,ns,...i})=>i).sort((a,b)=>a.name.localeCompare(b.name));
    const rows=await c.find({},{raw:true}).sort({_id:1}).toArray();
    assert(rows.every(Buffer.isBuffer));
    snapshot.push({name,options,indexes,rows:rows.map(r=>r.toString('base64'))});
  }
  return Buffer.from(JSON.stringify({source,collections:snapshot}));
}

export function unpack(bytes){
  const snapshot=JSON.parse(bytes);
  assert(snapshot.source===source);
  return snapshot.collections;
}
export function decode(row){
  return BSON.deserialize(Buffer.from(row,'base64'),{promoteValues:false});
}

export async function verified(id){
  assert(/^[0-9a-f]{64}$/.test(id));
  const bytes=protect(await readFile(join(root(),id+'.dpapi')),'Unprotect');
  assert.equal(hash(bytes),id);
  assert.equal((await readFile(join(root(),id+'.verified'),'utf8')),id);
  return bytes;
}

async function main(){
  const port=Number(process.argv[2]);
  assert(port>=30000 && port<=65535,'Supply the port of a disposable local restore instance');
  const from=local(), to=local(port);
  try {
    const db=from.db(source);
    const bytes=await capture(db);
    const collections=unpack(bytes);
    assert(collections.length>0);
    const id=hash(bytes);
    assert.equal(hash(await capture(db)),id,'Source changed during backup');
    await mkdir(root(),{recursive:true});
    const path=join(root(),id+'.dpapi');
    try {await writeFile(path,protect(bytes,'Protect'),{flag:'wx'})}
    catch(e){if(e.code!=='EEXIST')throw e}
    const restored=protect(await readFile(path),'Unprotect');
    assert.equal(hash(restored),id);
    const destination=to.db('pathline_restore_'+id.slice(0,16));
    assert.equal((await destination.listCollections().toArray()).length,0,'Restore only to fresh database');
    for(const {name,options,indexes,rows} of unpack(restored)){
      const c=await destination.createCollection(name,options);
      const secondary=indexes.filter(i=>i.name!=='_id_');
      if(secondary.length)await c.createIndexes(secondary);
      if(rows.length)await c.insertMany(rows.map(decode));
    }
    assert.equal(hash(await capture(destination)),id,'Restored BSON, options or indexes differ');
    assert.equal(hash(await capture(db)),id,'Source changed during verification');
    await writeFile(join(root(),id+'.verified'),id);
    console.log('Verified',path,collections.length,'collections',collections.reduce((s,c)=>s+c.rows.length,0),'documents');
  }finally{await from.close();await to.close()}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
  main().catch(e=>{console.error(e.name,e.code,e.name==='AssertionError'?e.message.split('\n')[0]:'Snapshot failed');process.exitCode=1});
