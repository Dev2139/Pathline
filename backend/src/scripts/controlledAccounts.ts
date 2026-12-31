import mongoose from 'mongoose';
import argon2 from 'argon2';
import {pathToFileURL} from 'node:url';
import {z} from 'zod';
import {DEFAULT_ROLE_PERMISSIONS} from '@pathline/shared-types';
import {UserModel} from '../models/User.js';
import {CustomerAccountModel} from '../models/CustomerBooking.js';
import {CollectionAgentModel,LaboratoryModel} from '../models/Partner.js';
import {ServiceAreaModel,StateModel} from '../models/Location.js';
import {AuditLogModel} from '../models/Governance.js';
import {getAgentWalletSummary} from '../services/earningsService.js';
import {controlledTenant} from '../utils/controlledTesting.js';
import {env} from '../config/env.js';

const person=z.object({name:z.string().trim().min(2),email:z.string().trim().email().toLowerCase()}).strict();
const privileged=person.extend({totp:z.string().regex(/^[A-Z2-7]{32}$/)});
const input=z.object({
  customer:person,agent:person,admin:privileged,superAdmin:privileged,
  pin:z.string().regex(/^\d{6}$/),phone:z.string().regex(/^(?:\+91)?[6-9]\d{9}$/).transform(p=>p.slice(-10))
}).strict();

export async function provision(raw:unknown,password:string|undefined,apply=false){
  if(!controlledTenant()||env.SMS_ENABLED||env.OTP_TEST_MODE)throw Error('Isolated offline test tenant required');
  const data=input.parse(raw);
  const {customer,agent,admin,superAdmin,phone,pin}=data;
  const emails=[customer,agent,admin,superAdmin].map(p=>p.email);
  if(new Set(emails).size!==4||admin.totp===superAdmin.totp)throw Error('Unique identities and MFA required');
  const area=await ServiceAreaModel.findOne({pincode:pin,isActive:true,isServiceable:{$ne:false},homeCollectionAvailable:true}).lean();
  if(!area?.state||!area.cityName||!await StateModel.exists({name:area.state,operationalStatus:'ACTIVE'}))throw Error('No operational geography');
  const labs=await LaboratoryModel.find({state:area.state,city:area.cityName,pincodes:pin,businessModel:'FRANCHISE',verificationStatus:'APPROVED',isActive:true}).select('_id').lean();
  if(!labs.length)throw Error('No authorized franchise coverage');
  const existing=await UserModel.find({$or:[{email:{$in:emails}},{phone},{portalScope:'super-admin',status:'ACTIVE'}]}).select('+testContactPhone');
  if(existing.length){
    const byEmail=emails.map(email=>existing.find(u=>u.email===email));
    if(existing.length!==4||byEmail.some((u,i)=>!u||u.status!=='ACTIVE'||u.testContactPhone!==phone||
      u.portalScope!==['customer','agent','admin','super-admin'][i]||u.role!==['PATIENT','COLLECTION_AGENT','REGIONAL_ADMIN','SUPER_ADMIN'][i]||
      (i>1&&(!u.mfaEnabled||!u.mfaSecret))||(i===0?u.phone!==phone:!!u.phone)))throw Error('Existing identity conflict');
    const [patient,collector,manager]=byEmail;
    if(!await CustomerAccountModel.exists({_id:patient!.customerAccountId,userId:patient!._id,phone,email:customer.email})||
       !await CollectionAgentModel.exists({_id:collector!.collectionAgentId,userId:collector!._id,phone,managingAdminId:manager!._id,pincodes:pin,controlledTestOnly:true})||
       !manager!.assignedAgentIds.some(id=>String(id)===String(collector!.collectionAgentId)))throw Error('Existing links require review');
    return 'unchanged';
  }
  if(await CustomerAccountModel.exists({$or:[{email:{$in:emails}},{phone}]})||await CollectionAgentModel.exists({phone}))throw Error('Profile collision');
  if(!apply)return 'ready';
  const secret=z.string().min(8).max(128).parse(password);
  const ids=Array.from({length:6},()=>new mongoose.Types.ObjectId());
  const [userId,agentUserId,adminId,superId,accountId,agentId]=ids;
  const coverage={assignedStates:[area.state],assignedCities:[area.cityName],assignedRegions:[area.state],assignedPincodes:[pin],assignedLaboratoryIds:labs.map(l=>l._id)};
  const profiles=[
    {_id:userId,phone,customerAccountId:accountId,role:'PATIENT',portalScope:'customer',permissions:DEFAULT_ROLE_PERMISSIONS.PATIENT},
    {_id:agentUserId,collectionAgentId:agentId,role:'COLLECTION_AGENT',portalScope:'agent',permissions:DEFAULT_ROLE_PERMISSIONS.COLLECTION_AGENT},
    {_id:adminId,...coverage,assignedAgentIds:[agentId],role:'REGIONAL_ADMIN',portalScope:'admin',mfaEnabled:true,mfaSecret:admin.totp,
      permissions:['bookings.read','bookings.assign','bookings.manage','agents.read','collection_partners.manage','laboratories.read','samples.read','reports.metadata.read','payments.read','analytics.read']},
    {_id:superId,role:'SUPER_ADMIN',portalScope:'super-admin',scopeType:'GLOBAL',assignedRegions:['*'],permissions:['*'],mfaEnabled:true,mfaSecret:superAdmin.totp}
  ];
  const hashes=await Promise.all(profiles.map(()=>argon2.hash(secret)));
  await mongoose.connection.transaction(async session=>{
    await UserModel.insertMany(profiles.map((p,i)=>({...p,roles:[p.role],portalScopes:[p.portalScope],testContactPhone:phone,
      email:emails[i],fullName:[customer,agent,admin,superAdmin][i]!.name,status:'ACTIVE',passwordHash:hashes[i]})),{session});
    await CustomerAccountModel.create([{_id:accountId,userId,phone,email:customer.email,fullName:customer.name,status:'ACTIVE'}],{session});
    await CollectionAgentModel.create([{_id:agentId,userId:agentUserId!,phone,fullName:agent.name,agentType:'PHLEBOTOMIST',
      qualification:'',kycVerified:false,controlledTestOnly:true,approvalStatus:'APPROVED',availability:'OFFLINE',
      state:area.state,city:area.cityName,zone:area.locality||pin,pincodes:[pin],authorizedLaboratoryIds:coverage.assignedLaboratoryIds,
      managingAdminId:adminId!,authorizedAdminIds:[adminId!]}],{session});
    await AuditLogModel.create([{actorId:'offline-test-bootstrap',actorEmail:'bootstrap@localhost.invalid',actorRole:'LOCAL_MAINTENANCE',
      portal:'super-admin',action:'TEST_ACCOUNT_INITIALIZATION',resourceType:'TestTenant',resourceId:mongoose.connection.name,
      correlationId:String(superId),summary:'Created four controlled identities. No compliance evidence issued.'}],{session});
  });
  const wallet=await getAgentWalletSummary(String(agentId));
  if(wallet.walletBalancePaise!==0||wallet.paidPaise!==0||wallet.pendingApprovalPaise!==0)throw Error('Unexpected wallet history');
  return 'created';
}

async function main(){
  if(env.NODE_ENV!=='test'||process.env.PATHLINE_CONTROLLED_TEST!=='1'||process.env.VERCEL||
    !/^mongodb:\/\/127\.0\.0\.1:\d+\/pathline_test_\d+\?replicaSet=rsTest$/.test(env.MONGO_URI))throw Error();
  await mongoose.connect(env.MONGO_URI,{autoIndex:false,autoCreate:false});
  try{
    const apply=process.argv.includes('--execute');
    if(apply)await Promise.all([UserModel.createIndexes(),CustomerAccountModel.createIndexes(),CollectionAgentModel.createIndexes()]);
    console.log(await provision(JSON.parse(process.env.PATHLINE_TEST_IDENTITIES??''),process.env.PATHLINE_TEST_PASSWORD,apply));
  }finally{await mongoose.disconnect()}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
  main().catch(()=>{console.error('Provisioning stopped. Check isolated database, coverage, identities and secret inputs.');process.exitCode=1});
