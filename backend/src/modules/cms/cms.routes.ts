import {live,draft,decide,link} from './publication.js';
import {emitSyncEvent} from '../../sockets/realtime.js';
﻿import { Router, type Router as RouterType } from "express";
import { z } from "zod";
import { authenticatePortal, recordAuditLog, requirePermission } from "../../middleware/auth.js";
import { sendSuccess } from "../../utils/response.js";
import { AppError } from "../../middleware/errorHandler.js";
import { AnnouncementModel, ContentDocumentModel, ContentVersionModel } from "../../models/Content.js";
import { sanitizeCmsHtml, slugify } from "../../utils/cms.js";

export const cmsRouter: RouterType = Router();
export const cmsPublicRouter: RouterType = Router();

const policyDefaults = [
  { key: "privacy-policy", title: "Privacy Policy", slug: "privacy-policy" },
  { key: "terms-and-conditions", title: "Terms & Conditions", slug: "terms-and-conditions" },
  { key: "refund-policy", title: "Refund Policy", slug: "refund-policy" },
  { key: "cancellation-policy", title: "Cancellation Policy", slug: "cancellation-policy" },
  { key: "cookie-policy", title: "Cookie Policy", slug: "cookie-policy" },
];

async function ensureDefaultPolicies(actor= "system") {
  for (const p of policyDefaults) {
    const existing = await ContentDocumentModel.findOne({ key: p.key });
    if (existing) continue;
    const doc = await ContentDocumentModel.create({ key: p.key, slug: p.slug, title: p.title, type: "POLICY", language: "en", createdBy: actor, updatedBy: actor });
    const version = await ContentVersionModel.create({ document: doc._id, versionNumber: 1, content: `<h2>${p.title}</h2><p>This policy will be published by Pathline administration.</p>`, contentFormat: "html", effectiveDate: new Date(), changeSummary: "Initial draft", createdBy: actor, isPublishedSnapshot: false });
    doc.draftVersion = version._id;
    await doc.save();
  }
}


cmsPublicRouter.get('/published',async(req,res,next)=>{
 try{res.setHeader('Cache-Control','no-store');sendSuccess(req,res,(await live('CUSTOMER')).filter(d=>d.type!=='SITE_SETTING' && (d.meta.active!==false || d.meta.kind==='section')));}catch(e){next(e)}
});
cmsPublicRouter.get(['/policies/:slug','/pages/:slug'],async(req,res,next)=>{
 try{const [row]=await live('CUSTOMER',String(req.params.slug));
 if(!row||row.meta.active===false||row.type==='SITE_SETTING'||(row.type==='POLICY')!==req.path.startsWith('/policies/'))throw new AppError('Content unavailable',404,'NOT_FOUND');
 res.setHeader('Cache-Control','no-store');sendSuccess(req,res,row)}catch(e){next(e)}
});
cmsPublicRouter.get("/announcements", async (req, res, next) => {
  try {
    const now = new Date();
    const audience = 'CUSTOMER';
    const location = req.query.location ? String(req.query.location) : undefined;
    const docs = await AnnouncementModel.find({
      status: { $in: ["ACTIVE", "SCHEDULED"] },
      $or: [{ targetAudience: "ALL" }, { targetAudience: audience }],
      $and: [
        { $or: [{ startDate: { $exists: false } }, { startDate: null }, { startDate: { $lte: now } }] },
        { $or: [{ endDate: { $exists: false } }, { endDate: null }, { endDate: { $gte: now } }] },
      ],
    }).sort({ updatedAt: -1 }).lean();
    const filtered = docs.filter((d) => !d.targetLocations?.length || (location && d.targetLocations.includes(location)));
    sendSuccess(req, res, filtered.map((d) => ({ id: String(d._id), title: d.title, message: d.message, announcementType: d.announcementType, targetAudience: d.targetAudience, targetLocations: d.targetLocations ?? [], startDate: d.startDate ?? null, endDate: d.endDate ?? null, ctaLabel: d.ctaLabel ?? null, ctaUrl: link.safeParse(d.ctaUrl).success?d.ctaUrl:null, status: d.status })));
  } catch (err) { next(err); }
});

cmsRouter.use(authenticatePortal(["super-admin"]));
cmsRouter.use(requirePermission("settings.manage"));

cmsRouter.get("/content", async (req, res, next) => {
  try {
    await ensureDefaultPolicies(req.principal?.email ?? "system");
    const type = req.query.type ? String(req.query.type).toUpperCase() : undefined;
    const filter: any = {};
    if (type) filter.type = type;
    const docs = await ContentDocumentModel.find(filter).sort({ type: 1, title: 1 }).lean();
    const ids = docs.flatMap((d) => [d.draftVersion, d.publishedVersion].filter(Boolean)) as any[];
    const versions = await ContentVersionModel.find({ _id: { $in: ids } }).lean();
    const vMap = new Map(versions.map((v) => [String(v._id), v]));
    sendSuccess(req, res, docs.map((d) => {
      const draft = d.draftVersion ? vMap.get(String(d.draftVersion)) : null;
      const pub = d.publishedVersion ? vMap.get(String(d.publishedVersion)) : null;
      return { id: String(d._id), key: d.key, slug: d.slug, title: draft?.meta?.title??d.title, type: d.type, language: d.language, draftVersion: draft?.versionNumber ?? null, publishedVersion: pub?.versionNumber ?? null, slides:draft?.meta?.slides,kind:draft?.meta?.kind??(d.type==='POLICY'?'policy':'page'),status:d.archivedAt?'ARCHIVED':draft?.isPublishedSnapshot?(draft.effectiveDate && draft.effectiveDate>new Date()?'SCHEDULED':draft.expiresAt && draft.expiresAt<=new Date()?'EXPIRED':'PUBLISHED'):draft?.approvedAt?'APPROVED':draft?.submittedAt?'UNDER REVIEW':'DRAFT', effectiveDate: pub?.effectiveDate ?? draft?.effectiveDate ?? null, lastUpdated: d.updatedAt, updatedBy: d.updatedBy ?? null };
    }));
  } catch (err) { next(err); }
});


cmsRouter.post('/content',async(req,res,next)=>{try{sendSuccess(req,res,await draft(req),201)}catch(e){next(e)}});
cmsRouter.get("/content/:id", async (req, res, next) => {
  try {
    const doc = await ContentDocumentModel.findById(req.params.id).lean();
    if (!doc) throw new AppError("Content not found.", 404, "NOT_FOUND");
    const [draft, published] = await Promise.all([doc.draftVersion ? ContentVersionModel.findById(doc.draftVersion).lean() : null, doc.publishedVersion ? ContentVersionModel.findById(doc.publishedVersion).lean() : null]);
    sendSuccess(req, res, { id: String(doc._id), key: doc.key, slug: doc.slug, title: doc.title, type: doc.type, language: doc.language, draft, published, updatedAt: doc.updatedAt });
  } catch (err) { next(err); }
});


cmsRouter.patch('/content/:id',async(req,res,next)=>{try{sendSuccess(req,res,await draft(req))}catch(e){next(e)}});
for(const action of ['approve','publish','submit','archive']){
 cmsRouter.post('/content/:id/'+action,requirePermission(action==='approve'?'legal.approve':action==='submit'?'settings.manage':'cms.publish'),async(req,res,next)=>{
 try{const state=await decide(req,action);emitSyncEvent('catalog:updated',{type:'content'});sendSuccess(req,res,state)}catch(e){next(e)}
 });
}
cmsRouter.get("/content/:id/versions", async (req, res, next) => {
  try {
    const doc = await ContentDocumentModel.findById(req.params.id).lean();
    if (!doc) throw new AppError("Content not found.", 404, "NOT_FOUND");
    const versions = await ContentVersionModel.find({ document: doc._id }).sort({ versionNumber: -1 }).lean();
    sendSuccess(req, res, versions.map((v) => ({ id: String(v._id),content:v.content,meta:v.meta,expiresAt:v.expiresAt,reviewerId:v.reviewerId,approvedAt:v.approvedAt, versionNumber: v.versionNumber, effectiveDate: v.effectiveDate ?? null, changeSummary: v.changeSummary ?? "", createdBy: v.createdBy ?? null, publishedBy: v.publishedBy ?? null, publishedAt: v.publishedAt ?? null, isPublishedSnapshot: v.isPublishedSnapshot, createdAt: v.createdAt })));
  } catch (err) { next(err); }
});


cmsRouter.post('/content/:id/restore',async(req,res,next)=>{try{sendSuccess(req,res,await draft(req,true))}catch(e){next(e)}});
// Announcements
cmsRouter.get("/announcements", async (_req, res, next) => {
  try {
    const items = await AnnouncementModel.find().sort({ updatedAt: -1 }).lean();
    sendSuccess(_req as any, res, items.map((a) => ({ ...a, id: String(a._id) })));
  } catch (err) { next(err); }
});

const annSchema = z.object({
  title: z.string().min(2), message: z.string().min(2),
  announcementType: z.enum(["BANNER","DASHBOARD","MAINTENANCE","HOLIDAY","SERVICE_UPDATE"]).default("BANNER"),
  targetAudience: z.enum(["ALL","CUSTOMER","ADMIN","LAB","AGENT"]).default("ALL"),
  targetLocations: z.array(z.string()).default([]),
  startDate: z.string().optional(), endDate: z.string().optional(),
  ctaLabel: z.string().optional(), ctaUrl: link.optional(),
  status: z.enum(["DRAFT","SCHEDULED","ACTIVE","EXPIRED","DISABLED"]).default("DRAFT"),
});

cmsRouter.post("/announcements", async (req, res, next) => {
  try {
    const body = annSchema.parse(req.body);
    const doc = await AnnouncementModel.create({ ...body, startDate: body.startDate ? new Date(body.startDate) : undefined, endDate: body.endDate ? new Date(body.endDate) : undefined, createdBy: req.principal?.email, updatedBy: req.principal?.email });
    await recordAuditLog(req, { action: "CMS_ANNOUNCEMENT_CREATE", resourceType: "Announcement", resourceId: String(doc._id), summary: `Created announcement ${doc.title}` });
    sendSuccess(req, res, { id: String(doc._id) }, 201);
  } catch (err) { next(err); }
});

cmsRouter.patch("/announcements/:id", async (req, res, next) => {
  try {
    const body = annSchema.partial().parse(req.body);
    const doc = await AnnouncementModel.findByIdAndUpdate(req.params.id, { ...body, ...(body.startDate ? { startDate: new Date(body.startDate) } : {}), ...(body.endDate ? { endDate: new Date(body.endDate) } : {}), updatedBy: req.principal?.email }, { new: true });
    if (!doc) throw new AppError("Announcement not found.", 404, "NOT_FOUND");
    await recordAuditLog(req, { action: "CMS_ANNOUNCEMENT_UPDATE", resourceType: "Announcement", resourceId: String(doc._id), summary: `Updated announcement ${doc.title}` });
    sendSuccess(req, res, { id: String(doc._id) });
  } catch (err) { next(err); }
});
