import {Router,type Router as RouterType,type Request,type RequestHandler} from 'express';
import mongoose from 'mongoose';
import { imageSize } from 'image-size';
import {z} from 'zod';
import {rateLimit} from 'express-rate-limit';
import {getAuthenticatedCustomer} from '../../middleware/customerAuth.js';
import {authenticatePortal,requirePermission} from '../../middleware/auth.js';
import {authenticateLab,type LabTokenPayload} from '../laboratory/labAuth.js';
import {authenticateAgentMiddleware,getAgentPrincipal} from '../agent/agentAuthContext.js';
import {sendSuccess} from '../../utils/response.js';
import {AppError} from '../../middleware/errorHandler.js';
import {Acknowledgement,MediaAsset,ContentVersionModel,ContentDocumentModel} from '../../models/Content.js';
import {UserModel} from '../../models/User.js';
import {audit,assetIds,conflict,live,decide} from './publication.js';

export const resources:RouterType=Router();
export const management:RouterType=Router();
const id=z.string().regex(/^[a-f0-9]{24}$/);
const page=(q:unknown)=>z.coerce.number().int().min(1).max(100000).parse(q??1);
const limited=rateLimit({windowMs:60000,max:40,standardHeaders:true,legacyHeaders:false});
function audienceRoutes(audience:string,middleware:RequestHandler,identity:(req:Request)=>Promise<{actor:string;role:string}>){
 const path='/agreements/'+audience.toLowerCase();
 resources.get(path,middleware,async(req,res,next)=>{
 try{
 const {actor}=await identity(req);
 const docs=(await live(audience,undefined,null,true)).filter(d=>d.type==='POLICY'&&d.digest);
 const accepted=await Acknowledgement.find({actor,audience,document:{$in:docs.map(d=>d.id)}}).lean();
 res.setHeader('Cache-Control','private, no-store');
 sendSuccess(req,res,docs.map(d=>({...d,acceptedAt:accepted.find(a=>String(a.version)===d.versionId)?.acceptedAt,
 priorAcceptance:accepted.some(a=>String(a.document)===d.id&&String(a.version)!==d.versionId)})));
 }catch(e){next(e)}
 });
 resources.get(path+'/files/:id',middleware,async(req,res,next)=>{
 try{
 await identity(req);
 const key=id.parse(req.params.id);
 const documents=await live(audience,undefined,null,true);
 const asset=documents.some(d=>d.meta.attachment===key)?await MediaAsset.findOne({_id:key,archivedAt:null}).select('+body'):null;
 if(!asset)throw new AppError('Attachment unavailable',404,'NOT_FOUND');
 res.setHeader('Cache-Control','private, no-store');
 sendSuccess(req,res,{base64:asset.body.toString('base64'),mime:asset.mime});
 }catch(e){next(e)}
 });
 resources.post(path,limited,middleware,async(req,res,next)=>{
 try{
 const {actor,role}=await identity(req);
 const input=z.object({versionId:id,accepted:z.literal(true),digest:z.string().length(64),slug:z.string().max(160)}).strict().parse(req.body);
 const result=await mongoose.connection.transaction(async session=>{
 const [d]=await live(audience,input.slug,session);
 if(!d||d.type!=='POLICY'||!d.digest||d.digest!==input.digest||d.versionId!==input.versionId)conflict('The published agreement changed. Read the latest version.');
 const filter={audience,actor,version:d.versionId};
 const existing=await Acknowledgement.findOne(filter).session(session);
 if(existing)return existing.acceptedAt;
 const record=new Acknowledgement({...filter,role,document:d.id,versionNumber:d.version,digest:d.digest});
 await record.save({session});return record.acceptedAt;
 });
 sendSuccess(req,res,{acceptedAt:result});
 }catch(e){next(e)}
 });
}
audienceRoutes('CUSTOMER',(_req,_res,next)=>next(),async req=>({actor:String((await getAuthenticatedCustomer(req))._id),role:'CUSTOMER'}));
audienceRoutes('LAB',authenticateLab,async req=>{const p=(req as unknown as {labPrincipal:LabTokenPayload}).labPrincipal;return {actor:p.userId,role:p.role}});
audienceRoutes('AGENT',authenticateAgentMiddleware,async req=>({actor:getAgentPrincipal(req).userId,role:'COLLECTION_AGENT'}));
audienceRoutes('ADMIN',authenticatePortal(['admin','super-admin']),async req=>({actor:req.principal!.userId,role:req.principal!.role}));

management.get('/compliance',requirePermission('audit.read'),async(req,res,next)=>{
 try {
   res.setHeader('Cache-Control','private, no-store');
   const audience=z.enum(['CUSTOMER','LAB','AGENT','ADMIN']).parse(req.query.audience);
   const docs=(await live(audience,undefined,null,true)).filter(d=>d.digest);
   const totals=await Acknowledgement.aggregate([
     {$match:{audience,version:{$in:docs.map(d=>new mongoose.Types.ObjectId(d.versionId))}}},
     {$group:{_id:'$version',count:{$sum:1}}}
   ]);
   const counts=new Map(totals.map(t=>[String(t._id),t.count]));
   sendSuccess(req,res,docs.map(d=>({
     id:d.id,title:d.title,version:d.version,versionId:d.versionId,
     mandatory:d.meta.mandatory,reviewDate:d.meta.reviewDate,expiresAt:d.expiresAt,
     acknowledgements:counts.get(d.versionId)??0
   })).sort((a,b)=>(a.reviewDate??'~').localeCompare(b.reviewDate??'~')));
 } catch(e){next(e)}
});
management.get('/acceptances',requirePermission('audit.read'),async(req,res,next)=>{
 try{
 res.setHeader('Cache-Control','private, no-store');
 const filter={...(req.query.document?{document:id.parse(req.query.document)}:{}),
   ...(req.query.version?{version:id.parse(req.query.version)}:{})};
 const items=await Acknowledgement.find(filter).sort({acceptedAt:-1}).skip((page(req.query.page)-1)*25).limit(25).populate('document','title slug').lean();
 sendSuccess(req,res,{items,total:await Acknowledgement.countDocuments(filter)});
 }catch(e){next(e)}
});
management.post('/media',limited,async(req,res,next)=>{
 try{
 const data=z.object({name:z.string().trim().min(1).max(120),alt:z.string().max(240),category:z.string().max(80),base64:z.string().max(1400000).regex(/^[A-Za-z0-9+/]+=*$/)}).strict().parse(req.body);
 const body=Buffer.from(data.base64,'base64');
 const signature=body.subarray(0,12).toString('hex');
 const mime=signature.startsWith('89504e470d0a1a0a')?'image/png':signature.startsWith('ffd8ff')?'image/jpeg':signature.startsWith('52494646')&&signature.endsWith('57454250')?'image/webp':signature.startsWith('255044462d')?'application/pdf':null;
 if(!mime||body.length<20||body.length>1048576)throw new AppError('Select a PNG, JPEG, WebP or PDF up to 1 MiB.',400,'INVALID_MEDIA');
 let dimensions: { width: number; height: number } | undefined;
 if (mime === 'application/pdf') {
   if (!body.subarray(-1024).toString('latin1').trimEnd().endsWith('%%EOF'))
     throw new AppError('Incomplete PDF.',400,'INVALID_MEDIA');
 } else {
   try {
     const {width,height,type}=imageSize(body);
     if (type !== (mime==='image/jpeg'?'jpg':mime.slice(6)) ||
         !width || !height || width>8192 || height>8192 || width*height>25000000)
       throw new Error();
     dimensions={width,height};
   } catch {
     throw new AppError('Invalid image or dimensions exceed 8192 pixels per side or 25 megapixels.',400,'INVALID_MEDIA');
   }
 }
 const asset=await mongoose.connection.transaction(async session=>{
 const a=new MediaAsset({...dimensions,name:data.name,alt:data.alt,category:data.category,body,bytes:body.length,mime,createdBy:req.principal!.userId});
 await a.save({session});await audit(req,session,'MEDIA_CREATE',String(a._id),mime);return a._id;
 });
 sendSuccess(req,res,{id:asset},201);
 }catch(e){next(e)}
});
management.get('/media',async(req,res,next)=>{
 try{
 const query=z.string().trim().max(80).parse(req.query.q??'').replace(/[.*+?^$()|[\]\\]/g,'\\$&');
 const re=new RegExp(query,'i');
 const filter={archivedAt:null,$or:[{name:re},{category:re},{alt:re}]};
 const items=await MediaAsset.find(filter).sort({createdAt:-1}).skip((page(req.query.page)-1)*24).limit(24).lean();
 const used=await ContentVersionModel.find({isPublishedSnapshot:true}).select('meta document').lean();
 sendSuccess(req,res,{items:items.map(a=>({...a,uses:new Set(used.filter(v=>assetIds(v.meta??{}).includes(String(a._id))).map(v=>String(v.document))).size})),total:await MediaAsset.countDocuments(filter)});
 }catch(e){next(e)}
});
management.get('/media/:id',async(req,res,next)=>{
 try{
 const asset=await MediaAsset.findOne({_id:id.parse(req.params.id),archivedAt:null}).select('+body');
 if(!asset)throw new AppError('Asset unavailable',404,'NOT_FOUND');
 res.setHeader('Cache-Control','private,no-store');sendSuccess(req,res,{url:'data:'+asset.mime+';base64,'+asset.body.toString('base64')});
 }catch(e){next(e)}
});
management.delete('/media/:id',requirePermission('cms.publish'),async(req,res,next)=>{
 try{
 const key=id.parse(req.params.id);
 await mongoose.connection.transaction(async session=>{
 const versions=await ContentVersionModel.find({isPublishedSnapshot:true}).select('meta').session(session).lean();
 if(versions.some(v=>assetIds(v.meta??{}).includes(key)))conflict('A published version references this asset.');
 const a=await MediaAsset.findOneAndUpdate({_id:key,archivedAt:null},{$set:{archivedAt:new Date()}},{session});
 if(!a)conflict('Media unavailable');
 await audit(req,session,'MEDIA_ARCHIVE',key,'Archived unused media');
 });
 sendSuccess(req,res,{archived:true});
 }catch(e){next(e)}
});
resources.get('/media/:id',async(req,res,next)=>{
 try{
 const key=id.parse(req.params.id);
 const allowed=(await live('CUSTOMER')).some(v=>v.type!=='SITE_SETTING'&&v.meta.active!==false&&assetIds(v.meta).includes(key));
 const asset=allowed?await MediaAsset.findOne({_id:key,archivedAt:null}).select('+body'):null;
 if(!asset)throw new AppError('Asset unavailable',404,'NOT_FOUND');
 res.set({'Content-Type':asset.mime,'X-Content-Type-Options':'nosniff','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; sandbox"});
 if(asset.mime==='application/pdf')res.attachment('pathline.pdf');
 res.send(asset.body);
 }catch(e){next(e)}
});

resources.use('/review',authenticatePortal(['admin']),async(req,res,next)=>{
 try{
 if(!await UserModel.exists({_id:req.principal!.userId,status:'ACTIVE',permissions:'legal.approve'}))throw new AppError('Legal review access required',403,'FORBIDDEN');
 res.setHeader('Cache-Control','private, no-store'); next();
 }catch(e){next(e)}
});
resources.get('/review',async(req,res,next)=>{
 try{
 const docs=await ContentDocumentModel.find({type:'POLICY',archivedAt:null}).select('draftVersion title').lean();
 const versions=await ContentVersionModel.find({_id:{$in:docs.map(d=>d.draftVersion).filter((v): v is NonNullable<typeof v> => Boolean(v))},submittedAt:{$ne:null},approvedAt:null,isPublishedSnapshot:false}).lean();
 sendSuccess(req,res,versions.map(v=>({id:v.document,versionId:v._id,version:v.versionNumber,title:v.meta?.title,meta:v.meta,content:v.content,change:v.changeSummary,author:v.createdBy,effectiveDate:v.effectiveDate,expiresAt:v.expiresAt})));
 }catch(e){next(e)}
});
resources.get('/review/files/:id',async(req,res,next)=>{
 try{
 const key=id.parse(req.params.id);
 const version=await ContentVersionModel.findOne({'meta.attachment':key,submittedAt:{$ne:null},approvedAt:null,isPublishedSnapshot:false}).select('_id').lean();
 const pending=version&&await ContentDocumentModel.exists({draftVersion:version._id,type:'POLICY',archivedAt:null});
 const asset=pending?await MediaAsset.findOne({_id:key,archivedAt:null}).select('+body'):null;
 if(!asset)throw new AppError('Attachment unavailable',404,'NOT_FOUND');
 sendSuccess(req,res,{base64:asset.body.toString('base64'),mime:asset.mime});
 }catch(e){next(e)}
});
resources.post('/review/:id',limited,async(req,res,next)=>{
 try{
 if(!await ContentDocumentModel.exists({_id:id.parse(req.params.id),type:'POLICY',archivedAt:null}))conflict('No pending policy');
 sendSuccess(req,res,await decide(req,'approve'));
 }catch(e){next(e)}
});
