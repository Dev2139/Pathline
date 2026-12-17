import { Router, type Router as RouterType } from "express";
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

async function ensureDefaultPolicies(actor = "system") {
  for (const p of policyDefaults) {
    const existing = await ContentDocumentModel.findOne({ key: p.key });
    if (existing) continue;
    const doc = await ContentDocumentModel.create({ key: p.key, slug: p.slug, title: p.title, type: "POLICY", language: "en", createdBy: actor, updatedBy: actor });
    const version = await ContentVersionModel.create({ document: doc._id, versionNumber: 1, content: `<h2>${p.title}</h2><p>This policy will be published by Pathline administration.</p>`, contentFormat: "html", effectiveDate: new Date(), changeSummary: "Initial draft", createdBy: actor, isPublishedSnapshot: false });
    doc.draftVersion = version._id;
    await doc.save();
  }
}

function toPublicPayload(doc: any, version: any) {
  return { key: doc.key, slug: doc.slug, title: doc.title, type: doc.type, language: doc.language, version: version?.versionNumber ?? null, effectiveDate: version?.effectiveDate ?? null, publishedAt: version?.publishedAt ?? null, updatedAt: version?.updatedAt ?? doc.updatedAt, content: version?.content ?? "", contentFormat: version?.contentFormat ?? "html", meta: version?.meta ?? {} };
}

cmsPublicRouter.get("/policies/:slug", async (req, res, next) => {
  try {
    await ensureDefaultPolicies();
    const slug = String(req.params.slug).toLowerCase();
    const doc = await ContentDocumentModel.findOne({ slug, type: "POLICY" }).lean();
    if (!doc?.publishedVersion) throw new AppError("Policy not found.", 404, "NOT_FOUND");
    const version = await ContentVersionModel.findById(doc.publishedVersion).lean();
    if (!version) throw new AppError("Policy not found.", 404, "NOT_FOUND");
    sendSuccess(req, res, toPublicPayload(doc, version));
  } catch (err) { next(err); }
});

cmsPublicRouter.get("/pages/:slug", async (req, res, next) => {
  try {
    const slug = String(req.params.slug).toLowerCase();
    const doc = await ContentDocumentModel.findOne({ slug, type: { $in: ["PAGE_SECTION", "SITE_SETTING", "FAQ"] } }).lean();
    if (!doc?.publishedVersion) throw new AppError("Content not found.", 404, "NOT_FOUND");
    const version = await ContentVersionModel.findById(doc.publishedVersion).lean();
    if (!version) throw new AppError("Content not found.", 404, "NOT_FOUND");
    sendSuccess(req, res, toPublicPayload(doc, version));
  } catch (err) { next(err); }
});

cmsPublicRouter.get("/announcements", async (req, res, next) => {
  try {
    const now = new Date();
    const audience = String(req.query.audience ?? "CUSTOMER").toUpperCase();
    const location = req.query.location ? String(req.query.location) : undefined;
    const docs = await AnnouncementModel.find({
      status: { $in: ["ACTIVE", "SCHEDULED"] },
      $or: [{ targetAudience: "ALL" }, { targetAudience: audience }],
      $and: [
        { $or: [{ startDate: { $exists: false } }, { startDate: null }, { startDate: { $lte: now } }] },
        { $or: [{ endDate: { $exists: false } }, { endDate: null }, { endDate: { $gte: now } }] },
      ],
    }).sort({ updatedAt: -1 }).lean();
    const filtered = docs.filter((d) => !location || !d.targetLocations?.length || d.targetLocations.includes(location));
    sendSuccess(req, res, filtered.map((d) => ({ id: String(d._id), title: d.title, message: d.message, announcementType: d.announcementType, targetAudience: d.targetAudience, targetLocations: d.targetLocations ?? [], startDate: d.startDate ?? null, endDate: d.endDate ?? null, ctaLabel: d.ctaLabel ?? null, ctaUrl: d.ctaUrl ?? null, status: d.status })));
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
      return { id: String(d._id), key: d.key, slug: d.slug, title: d.title, type: d.type, language: d.language, draftVersion: draft?.versionNumber ?? null, publishedVersion: pub?.versionNumber ?? null, status: pub ? "PUBLISHED" : "DRAFT", effectiveDate: pub?.effectiveDate ?? draft?.effectiveDate ?? null, lastUpdated: d.updatedAt, updatedBy: d.updatedBy ?? null };
    }));
  } catch (err) { next(err); }
});

const upsertSchema = z.object({
  key: z.string().min(2).max(120).optional(),
  slug: z.string().min(2).max(160).optional(),
  title: z.string().min(2).max(200),
  type: z.enum(["POLICY", "PAGE_SECTION", "ANNOUNCEMENT", "FAQ", "SITE_SETTING"]),
  language: z.string().default("en"),
  content: z.string().default(""),
  contentFormat: z.enum(["html", "json", "text"]).default("html"),
  effectiveDate: z.string().optional(),
  changeSummary: z.string().max(500).optional(),
  meta: z.record(z.unknown()).optional(),
});

cmsRouter.post("/content", async (req, res, next) => {
  try {
    const body = upsertSchema.parse(req.body);
    const key = (body.key || slugify(body.title)).toLowerCase();
    const slug = (body.slug || slugify(body.title)).toLowerCase();
    const exists = await ContentDocumentModel.findOne({ $or: [{ key }, { slug }] });
    if (exists) throw new AppError("Content key/slug already exists.", 409, "CONFLICT");
    const doc = await ContentDocumentModel.create({ key, slug, title: body.title, type: body.type, language: body.language || "en", createdBy: req.principal?.email, updatedBy: req.principal?.email });
    const version = await ContentVersionModel.create({ document: doc._id, versionNumber: 1, content: body.contentFormat === "html" ? sanitizeCmsHtml(body.content) : body.content, contentFormat: body.contentFormat, effectiveDate: body.effectiveDate ? new Date(body.effectiveDate) : undefined, changeSummary: body.changeSummary, meta: body.meta ?? {}, createdBy: req.principal?.email, isPublishedSnapshot: false });
    doc.draftVersion = version._id; await doc.save();
    await recordAuditLog(req, { action: "CMS_CONTENT_CREATE", resourceType: "ContentDocument", resourceId: String(doc._id), summary: `Created content ${doc.key}` });
    sendSuccess(req, res, { id: String(doc._id) }, 201);
  } catch (err) { next(err); }
});

cmsRouter.get("/content/:id", async (req, res, next) => {
  try {
    const doc = await ContentDocumentModel.findById(req.params.id).lean();
    if (!doc) throw new AppError("Content not found.", 404, "NOT_FOUND");
    const [draft, published] = await Promise.all([doc.draftVersion ? ContentVersionModel.findById(doc.draftVersion).lean() : null, doc.publishedVersion ? ContentVersionModel.findById(doc.publishedVersion).lean() : null]);
    sendSuccess(req, res, { id: String(doc._id), key: doc.key, slug: doc.slug, title: doc.title, type: doc.type, language: doc.language, draft, published, updatedAt: doc.updatedAt });
  } catch (err) { next(err); }
});

cmsRouter.patch("/content/:id", async (req, res, next) => {
  try {
    const body = upsertSchema.partial().parse(req.body);
    const doc = await ContentDocumentModel.findById(req.params.id);
    if (!doc) throw new AppError("Content not found.", 404, "NOT_FOUND");
    if (body.title) doc.title = body.title;
    if (body.slug) doc.slug = slugify(body.slug);
    if (body.language) doc.language = body.language;
    doc.updatedBy = req.principal?.email;
    const latest = await ContentVersionModel.findOne({ document: doc._id }).sort({ versionNumber: -1 }).lean();
    const shouldCreateVersion = body.content !== undefined || body.changeSummary !== undefined || body.effectiveDate !== undefined || body.meta !== undefined || body.contentFormat !== undefined;
    if (shouldCreateVersion) {
      const nextVersion = (latest?.versionNumber ?? 0) + 1;
      const contentFormat = body.contentFormat ?? latest?.contentFormat ?? "html";
      const v = await ContentVersionModel.create({ document: doc._id, versionNumber: nextVersion, content: contentFormat === "html" ? sanitizeCmsHtml(body.content ?? (latest?.content as string) ?? "") : (body.content ?? (latest?.content as string) ?? ""), contentFormat, effectiveDate: body.effectiveDate ? new Date(body.effectiveDate) : latest?.effectiveDate, changeSummary: body.changeSummary ?? "", meta: body.meta ?? latest?.meta ?? {}, createdBy: req.principal?.email, isPublishedSnapshot: false });
      doc.draftVersion = v._id;
    }
    await doc.save();
    await recordAuditLog(req, { action: "CMS_CONTENT_UPDATE", resourceType: "ContentDocument", resourceId: String(doc._id), summary: `Updated content ${doc.key}` });
    sendSuccess(req, res, { id: String(doc._id) });
  } catch (err) { next(err); }
});

cmsRouter.post("/content/:id/publish", async (req, res, next) => {
  try {
    const doc = await ContentDocumentModel.findById(req.params.id);
    if (!doc) throw new AppError("Content not found.", 404, "NOT_FOUND");
    const versionId = req.body?.versionId ? String(req.body.versionId) : (doc.draftVersion ? String(doc.draftVersion) : null);
    if (!versionId) throw new AppError("No draft version to publish.", 400, "NO_DRAFT");
    const version = await ContentVersionModel.findOne({ _id: versionId, document: doc._id });
    if (!version) throw new AppError("Version not found.", 404, "NOT_FOUND");
    version.isPublishedSnapshot = true; version.publishedAt = new Date(); version.publishedBy = req.principal?.email;
    if (!version.effectiveDate) version.effectiveDate = new Date();
    await version.save();
    doc.publishedVersion = version._id; doc.draftVersion = version._id; doc.updatedBy = req.principal?.email; await doc.save();
    await recordAuditLog(req, { action: "CMS_CONTENT_PUBLISH", resourceType: "ContentDocument", resourceId: String(doc._id), summary: `Published ${doc.key} v${version.versionNumber}` });
    sendSuccess(req, res, { id: String(doc._id), publishedVersion: version.versionNumber });
  } catch (err) { next(err); }
});

cmsRouter.get("/content/:id/versions", async (req, res, next) => {
  try {
    const doc = await ContentDocumentModel.findById(req.params.id).lean();
    if (!doc) throw new AppError("Content not found.", 404, "NOT_FOUND");
    const versions = await ContentVersionModel.find({ document: doc._id }).sort({ versionNumber: -1 }).lean();
    sendSuccess(req, res, versions.map((v) => ({ id: String(v._id), versionNumber: v.versionNumber, effectiveDate: v.effectiveDate ?? null, changeSummary: v.changeSummary ?? "", createdBy: v.createdBy ?? null, publishedBy: v.publishedBy ?? null, publishedAt: v.publishedAt ?? null, isPublishedSnapshot: v.isPublishedSnapshot, createdAt: v.createdAt })));
  } catch (err) { next(err); }
});

cmsRouter.post("/content/:id/restore", async (req, res, next) => {
  try {
    const doc = await ContentDocumentModel.findById(req.params.id);
    if (!doc) throw new AppError("Content not found.", 404, "NOT_FOUND");
    const source = await ContentVersionModel.findOne({ _id: String(req.body?.versionId ?? ""), document: doc._id }).lean();
    if (!source) throw new AppError("Version not found.", 404, "NOT_FOUND");
    const latest = await ContentVersionModel.findOne({ document: doc._id }).sort({ versionNumber: -1 }).lean();
    const nextVersion = (latest?.versionNumber ?? 0) + 1;
    const draft = await ContentVersionModel.create({ document: doc._id, versionNumber: nextVersion, content: source.content, contentFormat: source.contentFormat, effectiveDate: source.effectiveDate, changeSummary: `Restored from v${source.versionNumber}`, meta: source.meta ?? {}, createdBy: req.principal?.email, isPublishedSnapshot: false });
    doc.draftVersion = draft._id; doc.updatedBy = req.principal?.email; await doc.save();
    await recordAuditLog(req, { action: "CMS_CONTENT_RESTORE", resourceType: "ContentDocument", resourceId: String(doc._id), summary: `Restored ${doc.key} from v${source.versionNumber}` });
    sendSuccess(req, res, { draftVersion: nextVersion });
  } catch (err) { next(err); }
});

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
  ctaLabel: z.string().optional(), ctaUrl: z.string().optional(),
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
