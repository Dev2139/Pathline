import {Router,type Router as RouterType} from 'express';
import mongoose from 'mongoose';
import {z} from 'zod';
import {requirePermission,recordAuditLog} from '../../middleware/auth.js';
import {sendSuccess} from '../../utils/response.js';
import {AppError} from '../../middleware/errorHandler.js';
import {BookingModel,MedicalReportModel,SampleModel} from '../../models/Operations.js';
import {LaboratoryModel} from '../../models/Partner.js';
import {TransactionModel,SettlementModel} from '../../models/Finance.js';
import {CompensationRuleModel,EarningTransactionModel,PayoutModel} from '../../models/Earnings.js';
import {SmsNotificationRecordModel,WorkflowOtpChallengeModel} from '../../models/SmsNotification.js';
import {reconcileReceipt} from '../../services/reconcileReceipt.js';
import {PRODUCTION_BOOKING_FILTER} from '../../services/superAdminMetricsService.js';
import {dropReceiverSchema} from '../admin/dropReceiver.js';
import {AuditLogModel} from '../../models/Governance.js';
import {env} from '../../config/env.js';
import {emitSyncEvent} from '../../sockets/realtime.js';

export const oversight:RouterType=Router();
const views={
 bookings:[BookingModel,'bookings.read','bookingNumber status city laboratoryName assignedAgentName agentAcceptedAt pickupOtpVerifiedAt dropoffOtpVerifiedAt handover.handedOverAt updatedAt','bookingNumber'],
 reports:[MedicalReportModel,'bookings.read','bookingNumber status expectedCompletionAt processingStartedAt processingCompletedAt verifiedAt publishedAt','bookingNumber'],
 samples:[SampleModel,'bookings.read','bookingNumber sampleCode laboratoryName status collectedAt receivedAt custodyEvents.eventType custodyEvents.timestamp','bookingNumber'],
 receivers:[LaboratoryModel,'settings.manage','name city verificationStatus isActive dropReceiver.active dropReceiver.designation dropReceiver.staffId','name'],
 sms:[SmsNotificationRecordModel,'settings.read','bookingNumber templateKey status maskedRecipient providerMessageId sentAt deliveredAt sanitizedErrorCode attemptCount','bookingNumber'],
 otp:[WorkflowOtpChallengeModel,'settings.read','bookingNumber purpose status failedAttempts resendCount expiresAt verifiedAt','bookingNumber'],
 payments:[TransactionModel,'finance.view','bookingNumber status gateway method amountPaise commissionPaise reconciled','bookingNumber'],
 settlements:[SettlementModel,'finance.view','laboratoryName periodLabel grossPaise commissionPaise netPayablePaise status','laboratoryName'],
 earnings:[EarningTransactionModel,'finance.view','bookingId agentId totalPaise status','agentId'],
 payouts:[PayoutModel,'finance.view','periodLabel agentId totalPaise status','periodLabel'],
 rules:[CompensationRuleModel,'finance.view','name baseFeePaise leadCommissionPaise perKmPaise effectiveFrom effectiveTo isActive','name']
} as const;
const key=z.enum(['bookings','reports','samples','receivers','sms','otp','payments','settlements','earnings','payouts','rules']);
const query=z.object({page:z.coerce.number().int().min(1).max(100000).default(1),q:z.string().trim().max(80).default(''),
 from:z.string().date().optional(),to:z.string().date().optional(),status:z.string().regex(/^[A-Z_]*$/).optional(),
 order:z.enum(['asc','desc']).default('desc'),issue:z.enum(['pending','transit','missing','history','overdue','delivery','unconfigured','']).default('')});
oversight.get('/oversight/:view',(req,res,next)=>{
 const view=key.safeParse(req.params.view);if(!view.success)return next(new AppError('Unknown view',404,'NOT_FOUND'));
 return requirePermission(views[view.data][1])(req,res,next);
},async(req,res,next)=>{
 try{
 const view=key.parse(req.params.view);const [model,,fields,search]=views[view];
 const {page,q,from,to,status,order,issue}=query.parse(req.query);
 if(from&&to&&from>to)throw new AppError('End date precedes start date',400,'INVALID_RANGE');
 const filter:Record<string,unknown>=view==='bookings'?{...PRODUCTION_BOOKING_FILTER}:{};
 if(q)filter[search]=search==='agentId'?new mongoose.Types.ObjectId(z.string().regex(/^[a-f0-9]{24}$/i).parse(q)):new RegExp(q.replace(/[.*+?^$()|{}[\]\\]/g,'\\$&'),'i');
 if(from||to)filter.createdAt={...(from?{$gte:new Date(from+'T00:00:00+05:30')}:{}),...(to?{$lte:new Date(to+'T23:59:59.999+05:30')}:{})};
 if(status)filter.status=status;
 if(view==='bookings'){
 if(issue==='pending')Object.assign(filter,{status:'AGENT_ASSIGNED',agentAcceptedAt:null});
 if(issue==='transit')Object.assign(filter,{status:'SAMPLE_IN_TRANSIT',updatedAt:{$lt:new Date(Date.now()-7200000)}});
 if(issue==='missing')Object.assign(filter,{status:{$in:['COMPLETED','REPORT_PUBLISHED']},'smsLifecycle.reportDeliveredSentAt':null});
 if(issue==='history')filter.$expr={$ne:['$status',{$arrayElemAt:['$statusHistory.to',-1]}]};
 }
 if(view==='reports'&&issue==='overdue')Object.assign(filter,{expectedCompletionAt:{$lt:new Date()},status:{$nin:['PUBLISHED','CORRECTED','WITHDRAWN']}});
 if(view==='receivers'&&issue==='unconfigured')filter['dropReceiver.active']={$ne:true};
 if(view==='sms'&&issue==='delivery')filter.status={$in:['FAILED','PERMANENT_FAILURE','UNKNOWN_DELIVERY']};
 const projection=Object.fromEntries((fields+' createdAt').split(' ').map(k=>[k,1]));
 const sum=(status:string,field:string)=>({$sum:{$cond:[{$eq:['$status',status]},'$'+field,0]}});
 const [result]=await model.collection.aggregate([{$match:filter},{$sort:{createdAt:order==='desc'?-1:1,_id:-1}},{$facet:{
 ...(view==='bookings'||view==='payments'?{trend:[
   {$match:{createdAt:{$type:'date'}}},
   {$group:{_id:{$dateToString:{date:'$createdAt',timezone:'Asia/Kolkata',format:'%Y-%m-%d'}},
     count:{$sum:1},...(view==='payments'?{gross:sum('SUCCESS','amountPaise')}:{completed:{$sum:{$cond:[{$eq:['$status','COMPLETED']},1,0]}}})}},
   {$sort:{_id:-1}},{$limit:31}
 ]}:{}),
 items:[{$skip:(page-1)*25},{$limit:25},{$project:projection}],
 totals:[{$group:{_id:null,count:{$sum:1},...(view==='payments'?{gross:sum('SUCCESS','amountPaise'),commission:sum('SUCCESS','commissionPaise'),refunds:sum('REFUNDED','amountPaise')}:{})}}],
 groups:[{$group:{_id:{$ifNull:['$status','$verificationStatus']},count:{$sum:1}}},{$sort:{count:-1}}]
 }}],{maxTimeMS:10000}).toArray();
 await recordAuditLog(req,{action:'OVERSIGHT_READ',resourceType:view,resourceId:'page-'+page,summary:'Read operational summary'});
 res.setHeader('Cache-Control','private,no-store');
 sendSuccess(req,res,{items:result?.items??[],trend:result?.trend?.reverse()??[],groups:result?.groups??[],totals:result?.totals?.[0]??{count:0},
 ...(view==='receivers'?{testMode:env.LAB_DROP_OTP_TEST_MODE}:{}),database:mongoose.connection.readyState===1});
 }catch(e){next(e)}
});
oversight.post('/oversight/receivers/:id',requirePermission('settings.manage'),async(req,res,next)=>{
 try{
 const {receiver,reason}=z.object({receiver:dropReceiverSchema,reason:z.string().trim().min(5).max(150)}).parse(req.body);
 const actor=req.principal!;
 await mongoose.connection.transaction(async session=>{
 const lab=await LaboratoryModel.findOneAndUpdate({_id:req.params.id},{$set:{dropReceiver:receiver}},{session,runValidators:true}).select('+dropReceiver');
 if(!lab)throw new AppError('Laboratory unavailable',404,'NOT_FOUND');
 await AuditLogModel.create([{actorId:actor.userId,actorEmail:actor.email,actorRole:actor.role,portal:actor.portalScope,
 action:'RECEIVER_CONFIGURATION',resourceType:'Laboratory',resourceId:String(req.params.id),correlationId:req.correlationId??'unknown',
 summary:'Receiver active '+Boolean(lab.dropReceiver?.active)+' to '+receiver.active+' · '+reason.replace(/\d{6,}/g,'[redacted]')}],{session});
 });
 sendSuccess(req,res,{updated:true});
 }catch(e){next(e)}
});
oversight.post('/oversight/reconcile/:id',requirePermission('bookings.read'),async(req,res,next)=>{
 try{
 const bookingId=z.string().regex(/^[a-f0-9]{24}$/).parse(req.params.id);
 const {apply,approval}=z.object({apply:z.boolean().default(false),approval:z.string().trim().min(5).max(100).optional()}).strict().parse(req.body);
 const actor=req.principal!;
 if(apply&&(!approval||!actor.permissions.some(p=>['*','bookings.reconcile'].includes(p))))throw new AppError('Approval and reconciliation permission required',403,'FORBIDDEN');
 const result=await reconcileReceipt(bookingId,apply?actor.userId+' '+approval:undefined);
 await recordAuditLog(req,{action:apply?'RECONCILE_RECEIPT':'PREVIEW_RECEIPT',resourceType:'Booking',resourceId:bookingId,summary:result.result});
 if(result.result==='repaired')emitSyncEvent('booking:updated',{});
 sendSuccess(req,res,result);
 }catch(e){next(e)}
});
