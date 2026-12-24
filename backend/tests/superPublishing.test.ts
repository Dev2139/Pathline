import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import request from 'supertest';
import {beforeAll,afterAll,describe,it,expect} from 'vitest';
import {createApp} from '../src/app.js';
import {env} from '../src/config/env.js';
import {UserModel} from '../src/models/User.js';
import {LaboratoryModel,CollectionAgentModel} from '../src/models/Partner.js';
import {Acknowledgement} from '../src/models/Content.js';
import {AuditLogModel} from '../src/models/Governance.js';
import {TransactionModel} from '../src/models/Finance.js';
import {requireCurrentTerms} from '../src/modules/cms/publication.js';

describe.runIf(process.env.PATHLINE_TEST_MONGO)('Publication and governance',()=>{
const api=request(createApp()),cms='super-admin/cms/content',publications='content/published';
const post=(token:string,path:string,body:object)=>api.post('/api/v1/'+path).set('Authorization','Bearer '+token).send(body);
const get=(token:string,path:string)=>api.get('/api/v1/'+path).set('Authorization','Bearer '+token);
let owner:string,reviewer:string,regional:string,lab:string,agent:string,labId:string;
async function staff(portalScope:string,role:string,permissions:string[],extra:object={}){
 const email=new mongoose.Types.ObjectId()+'@example.test';
 const user={email,portalScope,role,permissions,status:'ACTIVE',fullName:'Test Staff',...extra};
 const {insertedId}=await UserModel.collection.insertOne(user);
 if('agentId' in extra)await CollectionAgentModel.updateOne({_id:extra.agentId},{$set:{userId:insertedId}});
 return jwt.sign({...user,userId:String(insertedId)},env.JWT_ACCESS_SECRET,{audience:portalScope,expiresIn:'10m'});
}
beforeAll(async()=>{
 const uri=process.env.PATHLINE_TEST_MONGO!;
 if(!/^mongodb:\/\/127\.0\.0\.1:\d+\/pathline_test_\d+(\?replicaSet=rsTest)?$/.test(uri))throw Error('Use an isolated local test database');
 await mongoose.connect(uri,{dbName:'pathline_test_'+Date.now()});
 owner=await staff('super-admin','SUPER_ADMIN',['*']);
 reviewer=await staff('admin','ADMIN',['legal.approve']);
 regional=await staff('admin','ADMIN',[]);
 const l=await LaboratoryModel.collection.insertOne({name:'Fixture Lab',verificationStatus:'APPROVED',isActive:true});
 labId=String(l.insertedId);
 lab=await staff('laboratory','LAB_OWNER',[],{laboratoryId:l.insertedId});
 const a=await CollectionAgentModel.collection.insertOne({approvalStatus:'APPROVED',isActive:true});
 agent=await staff('agent','COLLECTION_AGENT',[],{agentId:a.insertedId});
});
afterAll(()=>mongoose.disconnect());
const make=async(kind:string,audience='CUSTOMER',extra:object={})=>{
 const governed=['policy','agreement','sop'].includes(kind);
 const input={title:'Fixture '+kind,slug:'fixture-'+kind,type:governed?'POLICY':'PAGE_SECTION',meta:{kind,audience,mandatory:governed,reaccept:governed},content:'<p>Fixture only</p><script>alert(1)</script>',changeSummary:'Fixture',...extra};
 const created=await post(owner,cms,input).expect(201);
 const path=cms+'/'+created.body.data.id;
 const versionId=(await get(owner,path).expect(200)).body.data.draft._id;
 return {path,versionId,input};
};
it('isolates drafts, rejects unsafe links and stale edits, schedules releases and audits publication',async()=>{
 await get(regional,cms).expect(403);
 await get(regional,'content/review').expect(403);
 await get(reviewer,'super-admin/oversight/payments').expect(403);
 const {path,versionId,input}=await make('hero');
 expect((await get('',publications)).body.data).toHaveLength(0);
 await post(owner,cms,{...input,meta:{kind:'hero',href:'javascript:alert(1)'}}).expect(400);
 await post(owner,path+'/publish',{versionId}).expect(200);
 const {path:b,versionId:v}=await make('banner','CUSTOMER',{effectiveDate:new Date(Date.now()+600000).toISOString()});
 await post(owner,b+'/publish',{versionId:v}).expect(200);
 const visible=(await get('',publications).expect(200)).body.data;
 expect(visible).toHaveLength(1);
 expect(visible[0].content).not.toContain('script');
 await api.patch('/api/v1/'+path).set('Authorization','Bearer '+owner).send({...input,baseVersion:0}).expect(409);
 expect(await AuditLogModel.countDocuments({action:'CMS_PUBLISH'})).toBe(2);
});
it.each([['policy','CUSTOMER'],['agreement','LAB'],['sop','AGENT']])('requires independent review for %s',async(kind,audience)=>{
 const {path,versionId,input}=await make(kind,audience);
 const review='content/review/'+path.split('/').pop();
 await post(owner,path+'/publish',{versionId}).expect(409);
 await post(owner,path+'/submit',{versionId}).expect(200);
 await post(owner,path+'/approve',{versionId}).expect(409);
 await post(reviewer,review,{versionId}).expect(200);
 await post(owner,path+'/publish',{versionId}).expect(200);
 if(audience==='CUSTOMER'){await get('','content/policies/'+input.slug).expect(200);return}
 await get('','content/policies/'+input.slug).expect(404);
 const url='content/agreements/'+audience.toLowerCase(),token=audience==='LAB'?lab:agent;
 const [row]=(await get(token,url).expect(200)).body.data;
 const actor=(jwt.decode(token) as jwt.JwtPayload).userId;
 const check=()=>requireCurrentTerms(audience as 'LAB'|'AGENT',actor);
 await expect(check()).rejects.toThrow();
 const body={versionId,digest:row.digest,slug:row.slug,accepted:true};
 await post(token,url,{...body,accepted:false}).expect(400);
 await post(token,url,body).expect(200);
 await post(token,url,body).expect(200);
 await check();
 expect(await Acknowledgement.countDocuments({actor})).toBe(1);
 const report='super-admin/cms/compliance?audience='+audience;
 await get(regional,report).expect(403);
 expect((await get(owner,report).expect(200)).body.data).toMatchObject([{versionId,acknowledgements:1}]);
 expect((await get(owner,'super-admin/cms/acceptances?version='+versionId).expect(200)).body.data.total).toBe(1);
 await api.patch('/api/v1/'+path).set('Authorization','Bearer '+owner).send({...input,content:'Revised fixture',baseVersion:1}).expect(200);
 const next={versionId:(await get(owner,path)).body.data.draft._id};
 await post(owner,path+'/submit',next).expect(200);
 await post(reviewer,review,next).expect(200);
 await post(owner,path+'/publish',next).expect(200);
 expect((await get(owner,report).expect(200)).body.data).toMatchObject([{...next,acknowledgements:0}]);
 await expect(check()).rejects.toThrow();
 await post(token,url,body).expect(409);
});
it('validates media, limits public access and retains published images',async()=>{
 const path='super-admin/cms/media';
 const data={name:'fixture.png',alt:'Fixture',category:'Home',base64:'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='};
 await post(regional,path,data).expect(403);
 await post(owner,path,{...data,base64:Buffer.from('%PDF-1.7 incomplete document').toString('base64')}).expect(400);
 const key=(await post(owner,path,data).expect(201)).body.data.id;
 const url='content/media/'+key;
 await get('',url).expect(404);
 expect((await get(owner,path)).body.data.items[0]).toMatchObject({width:1,height:1,uses:0});
 const page=await make('page','CUSTOMER',{meta:{kind:'page',image:'/api/v1/'+url}});
 await post(owner,page.path+'/publish',{versionId:page.versionId}).expect(200);
 await get('',url).expect('Content-Type',/image\/png/).expect(200);
 await api.delete('/api/v1/'+path+'/'+key).set('Authorization','Bearer '+owner).expect(409);
});
it('groups successful amounts in paise by IST creation date and rejects reversed ranges',async()=>{
 const path='super-admin/oversight/payments';
 await TransactionModel.insertMany(['SUCCESS','SUCCESS','FAILED','REFUNDED'].map((status,i)=>({
   status,transactionRef:'test'+i,bookingNumber:'fixture',customerName:'Fixture',
   amountPaise:101+i,commissionPaise:10,createdAt:new Date('2026-01-01T18:31:00Z')
 })));
 await get(owner,path+'?from=2026-01-03&to=2026-01-02').expect(400);
 const {trend,totals,items}=(await get(owner,path+'?from=2026-01-02&to=2026-01-02').expect(200)).body.data;
 expect(trend).toEqual([{_id:'2026-01-02',count:4,gross:203}]);
 expect(totals).toMatchObject({gross:203,commission:20,refunds:104});
 expect(items[0]).not.toHaveProperty('customerName');
});
it.runIf(process.env.PATHLINE_BROWSER==='1')('renders published content and management screens at seven widths',async()=>{
 const privacy=await make('policy','CUSTOMER',{slug:'privacy-policy',title:'Privacy fixture'});
 const body={versionId:privacy.versionId};
 await post(owner,privacy.path+'/submit',body).expect(200);
 await post(reviewer,'content/review/'+privacy.path.split('/').pop(),body).expect(200);
 await post(owner,privacy.path+'/publish',body).expect(200);
 const server=createApp().listen(0,'127.0.0.1');
 await once(server,'listening');
 try {
   const addr=server.address();
   if(!addr||typeof addr==='string')throw Error('No loopback address');
   const child=spawn(process.execPath,['scripts/check-super-layout.mjs',String(addr.port)],{
     cwd:'../customer',windowsHide:true,stdio:['pipe','inherit','inherit']
   });
   child.stdin!.end(owner);
   expect((await once(child,'exit'))[0]).toBe(0);
 } finally {server.close()}
},120000);
it('configures receiver only for the selected laboratory and serves restricted ledger views',async()=>{
 await post(owner,'super-admin/oversight/receivers/'+labId,{receiver:{name:'Test Receiver',mobile:'9000000055',staffId:'F1',designation:'Receiver',active:true},reason:'Fixture verification'}).expect(200);
 expect((await LaboratoryModel.findById(labId).select('+dropReceiver'))?.dropReceiver?.mobile).toBe('+919000000055');
 for(const key of ['payments','sms','otp','bookings','receivers'])await get(owner,'super-admin/oversight/'+key).expect(200);
});
});
