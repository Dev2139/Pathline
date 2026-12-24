import { randomBytes,createHmac } from 'node:crypto';
import mongoose from 'mongoose';
import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import request from 'supertest';
import {createApp} from '../src/app.js';
import {env} from '../src/config/env.js';
import {provision} from '../src/scripts/controlledAccounts.js';
import {UserModel} from '../src/models/User.js';
import {CollectionAgentModel,LaboratoryModel} from '../src/models/Partner.js';
import {StateModel,ServiceAreaModel} from '../src/models/Location.js';
import {BookingModel} from '../src/models/Operations.js';
import {TransactionModel} from '../src/models/Finance.js';
import {CustomerPaymentModel} from '../src/models/CustomerBooking.js';
import {NotificationModel} from '../src/models/Identity.js';
import {EarningTransactionModel} from '../src/models/Earnings.js';
import {buildSuperAdminCommandOverview} from '../src/services/superAdminMetricsService.js';
import {testCollector} from '../src/utils/controlledTesting.js';

describe.runIf(process.env.PATHLINE_CONTROLLED_TEST==='1')('Isolated accounts',()=>{
 const api=request(createApp());
 const secret=randomBytes(20).toString('hex');
 const person=(name:string)=>({name:'Fixture '+name,email:name+'@example.test'});
 const totp=()=>Array.from(randomBytes(32),b=>'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'[b%32]).join('');
 const data={customer:person('patient'),agent:person('agent'),admin:{...person('admin'),totp:totp()},superAdmin:{...person('super'),totp:totp()},pin:'380015',phone:'9000000055'};
 const login=(identifier:string)=>api.post('/api/v1/auth/login').send({identifier,password:secret});
 const state='Gujarat',city='Ahmedabad';
 beforeAll(async()=>{
   if(env.NODE_ENV!=='test'||!/^mongodb:\/\/127\.0\.0\.1:\d+\/pathline_test_\d+\?replicaSet=rsTest$/.test(env.MONGO_URI))throw Error('Isolated database only');
   await mongoose.connect(env.MONGO_URI);
   if(await UserModel.exists({}))throw Error('Requires fresh database');
   await StateModel.create({name:state,code:'GJ',operationalStatus:'ACTIVE'});
   await ServiceAreaModel.create({state,cityName:city,pincode:data.pin,homeCollectionAvailable:true});
   await LaboratoryModel.collection.insertOne({name:'Test branch',state,city,pincodes:[data.pin],isActive:true,verificationStatus:'APPROVED',businessModel:'FRANCHISE'});
 });
 afterAll(()=>mongoose.disconnect());
 it('previews, creates and reruns without rotating credentials or faking KYC',async()=>{
   expect(await provision(data,undefined)).toBe('ready');
   expect(await provision(data,secret,true)).toBe('created');
   expect(await provision(data,randomBytes(20).toString('hex'),true)).toBe('unchanged');
   expect(await UserModel.countDocuments()).toBe(4);
   expect(await UserModel.countDocuments({phone:data.phone})).toBe(1);
   expect(await UserModel.countDocuments({passwordHash:/^\$argon2/})).toBe(4);
   const agent=await CollectionAgentModel.findOne().lean();
   expect(agent).toMatchObject({kycVerified:false,qualification:'',activeAssignments:0,completedCollections:0});
   expect(testCollector(agent)).toBe(true);
   expect(testCollector({})).toBe(false);
   expect(await UserModel.exists({_id:agent?.managingAdminId,assignedAgentIds:agent?._id,permissions:{$ne:'*'}})).toBeTruthy();
 });
 it('resolves phone only to patient and requires distinct staff MFA',async()=>{
   for(const [identifier,scope] of [[data.phone,'customer'],[data.customer.email,'customer'],[data.agent.email,'agent']]){
     const result=await login(identifier).expect(200);
     expect(result.body.data.user.portalScope).toBe(scope);
     const token=result.body.data.accessToken;
     await api.get('/api/v1/super-admin/cms/content').set('Authorization','Bearer '+token).expect(403);
     if(scope==='agent'){
       const r=await api.get('/api/v1/agent/dashboard').set('Authorization','Bearer '+token).expect(200);
       expect(r.body.data.profile.walletBalancePaise).toBe(0);
       expect(r.body.data.summary.todayAssigned).toBe(0);
     }
   }
   for(const staff of [data.admin,data.superAdmin]){
     const r=await login(staff.email).expect(200);
     expect(r.body.data.mfaRequired).toBe(true);
     expect(r.body.data.accessToken).toBeUndefined();
     const bits=[...staff.totp].map(c=>'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5,'0')).join('');
     const key=Buffer.from(bits.match(/.{8}/g)!.map(v=>parseInt(v,2)));
     const msg=Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));
     const digest=createHmac('sha1',key).update(msg).digest();
     const code=String((digest.readUInt32BE(digest[19]!&15)&0x7fffffff)%1000000).padStart(6,'0');
     const authenticated=await api.post('/api/v1/auth/verify-mfa').send({mfaToken:r.body.data.mfaToken,code}).expect(200);
     const isSuper=staff===data.superAdmin;
     expect(authenticated.body.data.user.portalScope).toBe(isSuper?'super-admin':'admin');
     await api.get('/api/v1/super-admin/oversight/payments').set('Authorization','Bearer '+authenticated.body.data.accessToken).expect(isSuper?200:403);
   }
 });
 it('keeps private notices and payments isolated across user and customer identifiers',async()=>{
   const patient=await UserModel.findOne({portalScope:'customer'}).orFail();
   const token=(await login(patient.email!)).body.data.accessToken;
   const get=(path:string)=>api.get('/api/v1/'+path).set('Authorization','Bearer '+token);
   expect((await get('customer/account-summary').expect(200)).body.data).toEqual({total:0,active:0,completed:0,cancelled:0,availableReports:0,pendingReports:0});
   expect((await get('customer/payment-history').expect(200)).body.data.total).toBe(0);
   const stranger=new mongoose.Types.ObjectId();
   for(const id of [patient._id,patient.customerAccountId,stranger,null]){
     await NotificationModel.create({recipientUserId:id,recipientPortalScope:'customer',type:'BOOKING',title:'Fixture',message:'Fixture'});
   }
   await NotificationModel.create({recipientUserId:patient._id,recipientPortalScope:'admin',type:'ADMIN',title:'Fixture',message:'Fixture'});
   expect((await get('notifications').expect(200)).body.data.items).toHaveLength(2);
   for(const id of [patient.customerAccountId,stranger]){
     await CustomerPaymentModel.create({customerId:id,bookingId:new mongoose.Types.ObjectId(),method:'ONLINE',amountPaise:111,gatewayPaymentId:'fixture-'+String(id)});
   }
   const rows=(await get('customer/payment-history').expect(200)).body.data;
   expect(rows.total).toBe(1);
   expect(rows.items[0]).not.toHaveProperty('gatewayPaymentId');
   await api.get('/api/v1/customer/payment-history').expect(401);
 });
 it('reports empty balances, then ledger amounts without assumed commission or task rates',async()=>{
   const overview=()=>buildSuperAdminCommandOverview({preset:'all',state});
   const empty=await overview();
   expect(empty.receiverIssues).toEqual(['Test branch']);
   expect(empty.inventory).toMatchObject({customers:1,collectors:1,admins:1,superAdmins:1,laboratories:1,areas:1,pins:1,orders:0,reports:0,samples:0});
   expect(empty.kpis).toMatchObject({totalBookings:0,totalPatients:1,platformCommissionPaise:0,paidPaymentsPaise:0,agentPayablesPaise:0});
   const agent=await CollectionAgentModel.findOne().orFail();
   const bookingNumber='TEST-LEDGER';
   const b=await BookingModel.collection.insertOne({bookingNumber,state,city,assignedAgentName:agent.fullName,status:'COMPLETED',paymentStatus:'PAID',totalPaise:50000,createdAt:new Date()});
   expect((await overview()).kpis).toMatchObject({totalBookings:1,platformCommissionPaise:0,paidPaymentsPaise:0,agentPayablesPaise:0});
   await TransactionModel.create({transactionRef:'FIXTURE',bookingNumber,amountPaise:50000,commissionPaise:1123,customerName:'Fixture',status:'SUCCESS'});
   await EarningTransactionModel.create({agentId:agent._id,bookingId:b.insertedId,bookingNumber,totalPaise:201,baseFeePaise:201,distanceFeePaise:0,status:'APPROVED'});
   const result=await overview();
   expect(result.kpis).toMatchObject({paidPaymentsPaise:50000,platformCommissionPaise:1123,agentPayablesPaise:201,contributionMarginPaise:922});
   expect(result.charts.revenueSeries[0]).toMatchObject({netPlatformRevenuePaise:1123,agentPayablesPaise:201});
   expect((await buildSuperAdminCommandOverview({preset:'all',state:'Other'})).kpis.paidPaymentsPaise).toBe(0);
 });
});
