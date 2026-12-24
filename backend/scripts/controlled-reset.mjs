import assert from 'node:assert/strict';
import {mongo} from 'mongoose';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {local,source,hash,capture,decode,unpack,verified} from './local-snapshot.mjs';

const reviewed=new Set(['bookings','samples','medicalreports','supporttickets','escalations','transactions','settlements','collectionagents','rewardledgers','phleboarearequests','users','customerreviews','partnerapplications']);
export async function plan(bytes){
  const data=Object.fromEntries(unpack(bytes).map(c=>[c.name,c.rows.map(decode)]));
  const seed=await readFile(new URL('../src/scripts/seed.ts',import.meta.url),'utf8');
  const fixture=await readFile(new URL('../tests/e2eLifecycle.test.ts',import.meta.url),'utf8');
  const templates=fixture.split("post('/api/v1/customer/partner-applications')").at(-1);
  const rows=[],ids={};
  const same=(a,b)=>String(a)===String(b);
  const references=(value,keys)=>{
    if(value==null)return false;
    if(typeof value==='string'||value._bsontype==='ObjectId')return keys.has(String(value));
    return typeof value==='object'&&!value._bsontype&&Object.values(value).some(v=>references(v,keys));
  };
  for(const [name,docs] of Object.entries(data)){
    const candidates=docs.filter(r=>{
      if(name==='customerreviews')return r.isDevSeed===true&&seed.includes(r.displayName)&&!r.bookingId&&!r.customerId;
      if(name!=='partnerapplications'||!r.applicationCode||!templates||!fixture.includes("post('/api/v1/customer/partner-applications')"))return false;
      return ['partnerType','applicantName','phone','email','city','state','roleOrBranches'].every(k=>
        typeof r[k]==='string'&&r[k].length&&templates.includes(k+": '"+r[k]+"'")) &&
        r.email.endsWith('@example.com') && +r.createdAt===+r.updatedAt && !r.userId&&!r.agentId&&!r.laboratoryId;
    }).filter(r=>{
      const keys=new Set([String(r._id),...(r.applicationCode?[r.applicationCode]:[])]);
      return !Object.values(data).some(group=>group.some(other=>other!==r&&references(other,keys)));
    });
    if(candidates.length)ids[name]=candidates.map(r=>String(r._id));
    rows.push({name,before:docs.length,proposed:candidates.length,retained:docs.length-candidates.length,
      review:reviewed.has(name)?docs.length-candidates.length:0});
  }
  const missing=(group,linked)=>group.filter(v=>!linked(v)).length;
  const b=data.bookings??[],labs=data.laboratories??[],tests=data.tests??[],packages=data.healthpackages??[];
  const checks={
    orphanBookingRefs:missing(['samples','medicalreports','transactions','escalations','supporttickets'].flatMap(k=>data[k]??[]),
      x=>b.some(y=>y.bookingNumber===x.bookingNumber&&(!x.bookingId||same(x.bookingId,y._id)))),
    missingCity:missing(data.serviceareas??[],x=>data.cities?.some(c=>same(c._id,x.cityId))),
    missingLabName:missing([...tests,...packages,...b],x=>labs.some(l=>l.name===x.laboratoryName)),
    missingCategory:missing([...tests,...packages],x=>data.healthcategories?.some(c=>c.slug===x.categorySlug)),
    unmatchedPackageNames:missing(packages.flatMap(p=>p.includedTestNames??[]),n=>tests.some(t=>t.name===n)),
    noLinkedLabUser:missing(labs,l=>data.users?.some(u=>u.portalScope==='laboratory'&&same(u.laboratoryId,l._id))),
    distinctAreaPins:new Set(data.serviceareas?.map(r=>r.pincode)).size,
    paidUnmarked:b.filter(r=>r.paymentStatus==='PAID'&&!r.isInternalTest).length
  };
  return {snapshot:hash(bytes),rows,ids,checks,create:[]};
}
export async function run(client=local()){
  try{
    const db=client.db(source);
    const bytes=await capture(db);
    const report=await plan(bytes);
    const digest=hash(JSON.stringify(report));
    console.table(report.rows);
    console.log(report.checks,'snapshot',report.snapshot,'approval digest',digest);
    if(!process.argv.includes('--execute'))return;
    assert(process.env.NODE_ENV==='development'&&!process.env.VERCEL);
    const expected=process.env.PATHLINE_RESET_APPROVAL;
    assert(expected && /^[a-f0-9]{64}$/.test(expected),'Missing exact approved plan digest');
    const audit=db.collection('auditlogs');
    const correlationId='reset-'+expected;
    const previous=await audit.findOne({correlationId,action:'LOCAL_FIXTURE_CLEANUP'});
    if(previous?.result==='SUCCESS'){console.log('Already applied');return}
    assert(!previous,'Prior attempt incomplete. Review before resuming.');
    assert(expected===digest,'Reapprove changed snapshot or plan');
    assert(hash(await verified(report.snapshot))===report.snapshot);
    assert(process.env.PATHLINE_WRITES_PAUSED==='yes','Pause application writers before executing');
    const actor=process.env.USERNAME;
    assert(actor,'Local operator required');
    assert(Object.keys(report.ids).length>0,'Nothing eligible');
    assert(hash(await capture(db))===report.snapshot,'Data changed');
    // Standalone MongoDB: write intent first and never silently retry a partial operation.
    const now=new Date();
    const record={_id:new mongo.ObjectId(expected.slice(0,24)),correlationId,actorId:'local:'+actor,actorEmail:'local-operator@localhost.invalid',actorRole:'LOCAL_MAINTENANCE',
      portal:'super-admin',action:'LOCAL_FIXTURE_CLEANUP',resourceType:'LocalDatabase',resourceId:source,
      summary:'Approved fixture cleanup started. Snapshot '+report.snapshot,result:'DENIED',createdAt:now,updatedAt:now};
    const {insertedId}=await audit.insertOne(record,{writeConcern:{w:1,j:true}});
    for(const [name,ids] of Object.entries(report.ids)){
      assert(['customerreviews','partnerapplications'].includes(name));
      const c=unpack(bytes).find(item=>item.name===name);
      for(const id of ids){
        const raw=c.rows.find(row=>String(decode(row)._id)===id);
        const old=decode(raw);
        const result=await db.collection(name).deleteOne({_id:old._id,$expr:{$eq:['$$ROOT',{$literal:old}]}},{writeConcern:{w:1,j:true}});
        assert(result.deletedCount===1,'Concurrent change. Reinspect source.');
      }
    }
    const after=unpack(await capture(db));
    for(const c of unpack(bytes)){
      const current=after.find(v=>v.name===c.name);
      const keep=c.rows.filter(row=>!report.ids[c.name]?.includes(String(decode(row)._id)));
      const actual=current.rows.filter(row=>c.name!=='auditlogs'||String(decode(row)._id)!==String(insertedId));
      assert(hash(JSON.stringify(keep))===hash(JSON.stringify(actual)),'Preservation check failed');
    }
    const counts=report.rows.filter(r=>r.proposed).map(r=>r.name+'='+r.proposed).join(', ');
    await audit.updateOne({_id:insertedId},{$set:{updatedAt:new Date(),result:'SUCCESS',summary:counts+' snapshot '+report.snapshot}},{writeConcern:{w:1,j:true}});
    console.log('Verified cleanup',counts);
  }finally{await client.close()}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
  run().catch(e=>{console.error(e.name,e.code,e.name==='AssertionError'?e.message.split('\n')[0]:'Reset halted');process.exitCode=1});
