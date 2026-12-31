import {createHash} from 'node:crypto';
import type {Request} from 'express';
import mongoose,{type ClientSession} from 'mongoose';
import {z} from 'zod';
import {Acknowledgement,ContentDocumentModel as Docs,ContentVersionModel as Versions,MediaAsset,type IContentDocument,type IContentVersion} from '../../models/Content.js';
import {AuditLogModel} from '../../models/Governance.js';
import {AppError} from '../../middleware/errorHandler.js';
import {sanitizeCmsHtml,slugify} from '../../utils/cms.js';

export const link=z.string().trim().max(500).refine(v=>{
 if(!v)return true;
 if(/[\\\s\x00-\x1f]/.test(v))return false;
 if(v.startsWith('/'))return !v.startsWith('//');
 try{return new URL(v).protocol==='https:'}catch{return false}
},'Use a site path or HTTPS address');
const image=link.refine(v=>!v || /^\/(?!\/)|^https:\/\/res\.cloudinary\.com\//.test(v),'Use a local or Cloudinary image');
const text=z.string().trim().max(500);
const id=z.string().regex(/^[a-f0-9]{24}$/i);
const color=z.string().regex(/^#[a-f0-9]{6}$/i);
const meta=z.object({
 kind:z.enum(['hero','slide-order','banner','section','page','faq','navigation','footer','policy','agreement','sop','announcement']).optional(),
 slides:z.array(id).min(1).max(100).refine(a=>new Set(a).size===a.length).optional(),
 audience:z.enum(['CUSTOMER','LAB','AGENT','ADMIN']).default('CUSTOMER'),
 category:text.optional(),summary:text.optional(),mandatory:z.boolean().default(false),reaccept:z.boolean().default(false),
 reviewDate:z.string().date().optional(),attachment:id.optional(),image:image.optional(),mobileImage:image.optional(),tabletImage:image.optional(),alt:text.optional(),
 mobileTitle:text.optional(),subtitle:text.optional(),promo:text.optional(),description:text.optional(),background:color.optional(),color:color.optional(),
 focalX:z.number().min(0).max(100).optional(),focalY:z.number().min(0).max(100).optional(),overlay:z.number().min(0).max(90).optional(),
 align:z.enum(['left','center','right']).optional(),cta:text.optional(),href:link.optional(),secondary:text.optional(),secondaryHref:link.optional(),
 priority:z.number().int().min(0).max(10000).default(100),active:z.boolean().default(true),city:text.optional(),
 placement:text.optional(),interval:z.number().int().min(3).max(120).optional(),autoplay:z.boolean().optional(),
 seoTitle:text.optional(),seoDescription:text.optional(),canonical:link.optional(),indexable:z.boolean().optional(),ogTitle:text.optional(),ogDescription:text.optional(),
}).strict();
const input=z.object({key:text.optional(),slug:text.optional(),title:text.min(2).max(200),type:z.enum(['POLICY','PAGE_SECTION','FAQ','SITE_SETTING','ANNOUNCEMENT']),
language:z.string().regex(/^[a-zA-Z-]{2,12}$/).default('en'),content:z.string().max(180000).default(''),contentFormat:z.enum(['html','text']).default('html'),
effectiveDate:z.string().datetime().optional(),expiresAt:z.string().datetime().optional(),changeSummary:text.default(''),meta:meta.prefault({}),baseVersion:z.number().int().optional()});
export function conflict(message:string):never{throw new AppError(message,409,'CONTENT_CONFLICT')}
export async function audit(req:Request,session:ClientSession,action:string,resourceId:string,summary:string){
 const p=req.principal!;
 await AuditLogModel.create([{actorId:p.userId,actorEmail:p.email||'staff',actorRole:p.role,portal:p.portalScope,
 action,resourceType:'Content',resourceId,summary,correlationId:req.correlationId||'unknown'}],{session});
}
export async function draft(req:Request,restore=false){
 return mongoose.connection.transaction(async session=>{
 const docId=req.params.id;
 let doc=docId?await Docs.findById(id.parse(docId)).session(session):null;
 if(docId&&!doc)throw new AppError('Document unavailable',404,'NOT_FOUND');
 const last=doc?await Versions.findOne({document:doc._id}).sort({versionNumber:-1}).session(session):null;
 if(doc && req.body.baseVersion!==last?.versionNumber)conflict('A newer edit exists. Reload the document.');
 const source=restore?await Versions.findOne({document:doc?._id,_id:id.parse(req.body.versionId)}).session(session):null;
 if(restore&&!source)conflict('Source version not found');
 const {title:priorTitle,language:priorLanguage,...priorMeta}=(source??last)?.meta??{};
 const data=input.parse(source?{type:doc?.type,title:priorTitle??doc?.title,language:priorLanguage??doc?.language,content:source.content,
 changeSummary:'Restored version '+source.versionNumber,meta:priorMeta}:{
 ...(doc?{title:priorTitle??doc.title,language:priorLanguage??doc.language,type:doc.type,content:last?.content,meta:priorMeta}:{}),...req.body});
 const m=data.meta;
 m.kind??=data.type==='POLICY'?'policy':data.type==='FAQ'?'faq':'page';
 if((data.type==='POLICY')!==['policy','agreement','sop'].includes(m.kind))conflict('Choose the correct content type');
 if(data.type!=='POLICY' && (m.mandatory||m.reaccept||m.audience!=='CUSTOMER'))conflict('Only governed documents can require acceptance or restrict readership');
 if(m.kind==='slide-order' && !m.slides)conflict('Select slides');
 if(data.type==='POLICY' && (m.city || !m.active))conflict('Use controlled archival for policies');
 if(doc && (doc.type!==data.type || last?.meta?.audience && last.meta.audience!==m.audience || last?.meta?.kind && last.meta.kind!==m.kind))conflict('Type and audience are fixed');
 if(!doc){
 const slug=slugify(data.slug||data.key||data.title);
 if((slug==='homepage-slide-order')!==(m.kind==='slide-order'))conflict('Reserved slide order document');
 if(!slug || /^(super-admin|admin|agent|laboratory|api|login|register|checkout|account|track|reports|homepage-sliders|blog-)(-|$)/.test(slug))conflict('Reserved address');
 doc=new Docs({title:data.title,key:slug,slug,type:data.type,language:data.language,createdBy:req.principal!.email});
 }
 if(doc.key==='homepage-sliders'||doc.key.startsWith('blog-'))conflict('Use the original editor for this content');
 if(data.expiresAt && Date.parse(data.expiresAt)<=Math.max(Date.now(),Date.parse(data.effectiveDate||'')||0))conflict('Expiry must follow activation');
 const content=sanitizeCmsHtml(data.content);
 if(data.type==='POLICY' && (!content.replace(/<[^>]+>/g,'').trim()||content.includes('This policy will be published by Pathline administration.')))conflict('Enter the reviewed source text');
 const version=new Versions({document:doc._id,versionNumber:(last?.versionNumber??0)+1,content,contentFormat:'html',
 effectiveDate:data.effectiveDate,expiresAt:data.expiresAt,changeSummary:data.changeSummary,meta:{...m,title:data.title,language:data.language},
 createdBy:req.principal!.email,authorId:req.principal!.userId});
 await version.save({session});
 doc.draftVersion=version._id;doc.updatedBy=req.principal!.email;
 await doc.save({session});
 await audit(req,session,'CMS_DRAFT',String(doc._id),'Draft v'+version.versionNumber);
 return {id:String(doc._id),draftVersion:version.versionNumber};
 });
}
export function assetIds(m:Record<string,unknown>){
 return [...new Set([m.attachment,...[m.image,m.mobileImage,m.tabletImage].map(x=>String(x).match(/^\/api\/v1\/content\/media\/([a-f0-9]{24})$/)?.[1])].filter((x):x is string=>typeof x==='string'&&!!x))];
}
export async function decide(req:Request,action:string){
 const actor=req.principal!;
 const versionId=id.parse(req.body.versionId);
 return mongoose.connection.transaction(async session=>{
 const d=await Docs.findOne({_id:id.parse(req.params.id),draftVersion:versionId}).session(session);
 if(!d)conflict('Refresh before reviewing this draft');
 const v=await Versions.findOne({_id:versionId,document:d._id}).session(session);
 if(!v)conflict('Missing version');
 const governed=d.type==='POLICY';
 if(action==='archive'){
 if(governed && !actor.permissions.some(p=>['*','legal.approve'].includes(p)))throw new AppError('Approval required',403,'FORBIDDEN');
 d.archivedAt=new Date();await d.save({session});
 }else{
 if(v.isPublishedSnapshot)conflict('Create a new draft to change a publication');
 if(action==='submit'){
 if(v.submittedAt||!v.authorId||!v.changeSummary)conflict('Save a new draft with a change summary first');
 v.submittedAt=new Date();
 }else if(action==='approve'){
 if(!v.submittedAt||v.approvedAt||actor.userId===v.authorId)conflict('A different authorized reviewer must approve a submitted draft');
 v.reviewerId=actor.userId;v.approverId=actor.userId;v.approvedAt=new Date();
 }else{
 if(governed&&!v.approvedAt)conflict('Legal approval required');
 if(v.expiresAt&&v.expiresAt<=new Date())conflict('Draft expired');
 const ids=assetIds(v.meta??{});
 if(v.meta?.attachment&&!await MediaAsset.exists({_id:v.meta.attachment,mime:'application/pdf',archivedAt:null}).session(session))conflict('Select a valid PDF');
 if(ids.length){
 const result=await MediaAsset.updateMany({_id:{$in:ids},archivedAt:null},{$inc:{usageRevision:1}},{session});
 if(result.matchedCount!==ids.length)conflict('Replace missing media first');
 }
 v.publishedAt=new Date();v.effectiveDate??=v.publishedAt;v.publishedBy=actor.email;v.isPublishedSnapshot=true;
 v.digest=createHash('sha256').update(JSON.stringify([d.slug,v.versionNumber,v.content,v.meta,v.effectiveDate,v.expiresAt])).digest('hex');
 d.publishedVersion=v._id;d.archivedAt=undefined;await d.save({session});
 }
 await v.save({session});
 }
 await audit(req,session,'CMS_'+action.toUpperCase(),String(d._id),action+' v'+v.versionNumber);
 return {id:String(d._id),publishedVersion:v.isPublishedSnapshot?v.versionNumber:null};
 });
}
type Doc=Pick<IContentDocument,'key'|'slug'|'title'|'type'|'language'|'_id'>;
export function present(d:Doc,v:Pick<IContentVersion,'_id'|'meta'|'content'|'versionNumber'|'effectiveDate'|'expiresAt'|'publishedAt'|'digest'|'contentFormat'>){
 const m=v.meta??{};
 return {id:String(d._id),versionId:String(v._id),slug:d.slug,key:d.key,title:m.title??d.title,type:d.type,language:m.language??d.language,
 version:v.versionNumber,content:d.key==='homepage-sliders'&&v.contentFormat==='json'?v.content:sanitizeCmsHtml(v.content),contentFormat:v.contentFormat,meta:{...meta.strip().parse(m)},
 effectiveDate:v.effectiveDate,expiresAt:v.expiresAt,publishedAt:v.publishedAt,updatedAt:v.publishedAt,digest:v.digest};
}
export async function live(audience:string,slug?:string,session:ClientSession|null=null,policiesOnly=false){
 const now=new Date();
 const docs=await Docs.find({archivedAt:null,publishedVersion:{$ne:null},...(slug?{slug}:{}),...(audience==='CUSTOMER'&&!policiesOnly?{type:{$ne:'SITE_SETTING'}}:{type:'POLICY'})}).session(session).lean();
 // Select the latest effective release before evaluating expiry. Expiry never revives superseded terms.
 const rows=await Versions.aggregate([{$match:{document:{$in:docs.map(d=>d._id)},isPublishedSnapshot:true,
 $or:[{effectiveDate:null},{effectiveDate:{$lte:now}}]}},{$sort:{versionNumber:-1}},{$group:{_id:'$document',v:{$first:'$$ROOT'}}}]).session(session);
 const byId=new Map(docs.map(d=>[String(d._id),d]));
 return rows.flatMap(({_id,v})=>{
 const d=byId.get(String(_id));
 if(!d||v.expiresAt&&v.expiresAt<=now||(v.meta?.audience??'CUSTOMER')!==audience)return [];
 return [present(d,v)];
 });
}

export async function requireCurrentTerms(audience:'CUSTOMER'|'AGENT'|'LAB',actor:string){
 const required=(await live(audience,undefined,null,true)).filter(d=>d.type==='POLICY'&&d.meta.mandatory&&d.digest);
 if(!required.length)return;
 const accepted=await Acknowledgement.find({audience,actor,document:{$in:required.map(r=>r.id)}}).lean();
 if(required.some(d=>!accepted.some(a=>String(a.document)===d.id&&(String(a.version)===d.versionId||!d.meta.reaccept))))
   throw new AppError('Review and acknowledge the current agreements before starting new work.',409,'AGREEMENT_REQUIRED');
}
