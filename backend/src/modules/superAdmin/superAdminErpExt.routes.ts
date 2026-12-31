import { Router, type RequestHandler, type Router as RouterType } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { recordAuditLog, requirePermission } from '../../middleware/auth.js';
import { AppError } from '../../middleware/errorHandler.js';
import { sendSuccess } from '../../utils/response.js';
import { emitSyncEvent } from '../../sockets/realtime.js';
import { dispatchNotification } from '../../services/notificationService.js';
import { completePayout } from '../../services/earningsService.js';
import {
  CompensationRuleModel,
  EarningTransactionModel,
  PayoutModel,
} from '../../models/Earnings.js';
import { CollectionAgentModel } from '../../models/Partner.js';
import { CouponModel } from '../../models/Finance.js';
import {
  CustomerReviewModel,
  PricingRuleModel,
  RewardLedgerModel,
} from '../../models/ControlTower.js';
import { ContentDocumentModel, ContentVersionModel } from '../../models/Content.js';
import { sanitizeCmsHtml, slugify } from '../../utils/cms.js';

export const superAdminErpExtRouter: RouterType = Router();

function toActorObjectId(rawId?: string): mongoose.Types.ObjectId {
  if (rawId && mongoose.Types.ObjectId.isValid(rawId)) {
    return new mongoose.Types.ObjectId(rawId);
  }
  return new mongoose.Types.ObjectId();
}

/* -------------------------------------------------------------------------- */
/* 1. Phlebotomist Wallet Withdrawal Approval, UTR Payout & Reject/Unlock     */
/* -------------------------------------------------------------------------- */

superAdminErpExtRouter.post(
  '/payouts/withdrawals/:id/approve',
  requirePermission('settlements.manage'),
  async (req, res, next) => {
    try {
      const payoutId = String(req.params.id);
      if (!mongoose.Types.ObjectId.isValid(payoutId)) {
        throw new AppError('Invalid payout request id', 400, 'VALIDATION_ERROR');
      }
      const payout = await PayoutModel.findOneAndUpdate(
        { _id: payoutId, status: 'PENDING' },
        {
          $set: {
            status: 'PROCESSING',
            initiatedAt: new Date(),
            updatedBy: toActorObjectId(req.principal?.userId),
          },
        },
        { new: true },
      ).lean();

      if (!payout) {
        throw new AppError('Pending payout request not found', 409, 'INVALID_STATE');
      }

      await recordAuditLog(req, {
        action: 'APPROVE_AGENT_WITHDRAWAL',
        resourceType: 'Payout',
        resourceId: String(payout._id),
        summary: `Approved withdrawal ${payout.periodLabel} (${payout.totalPaise} paise) for processing`,
      });
      sendSuccess(req, res, payout);
    } catch (err) {
      next(err);
    }
  },
);

superAdminErpExtRouter.post(
  '/payouts/withdrawals/:id/mark-paid',
  requirePermission('settlements.manage'),
  async (req, res, next) => {
    try {
      const { utr } = z.object({ utr: z.string().trim().min(4).max(80) }).parse(req.body);
      const payoutId = String(req.params.id);
      if (!mongoose.Types.ObjectId.isValid(payoutId)) {
        throw new AppError('Invalid payout request id', 400, 'VALIDATION_ERROR');
      }
      const existing = await PayoutModel.findById(payoutId).lean();
      if (!existing) throw new AppError('Payout request not found', 404, 'NOT_FOUND');
      if (!['PENDING', 'PROCESSING'].includes(existing.status)) {
        throw new AppError('Only pending or processing payouts can be settled', 409, 'INVALID_STATE');
      }

      const completed = await completePayout(
        existing._id,
        utr,
        toActorObjectId(req.principal?.userId),
      );
      if (!completed) {
        throw new AppError(
          'Payout status changed concurrently before settlement could complete',
          409,
          'INVALID_STATE',
        );
      }

      const agent = await CollectionAgentModel.findById(existing.agentId).select('userId fullName').lean();
      await dispatchNotification({
        recipientUserId: agent?.userId ?? undefined,
        recipientPortalScope: 'agent',
        type: 'PAYOUT_DISBURSED',
        title: 'Wallet Withdrawal Settled',
        message: `₹${(existing.totalPaise / 100).toFixed(2)} settled via ${existing.payoutMethod ?? 'UPI'} (UTR: ${utr}).`,
        entityType: 'Payout',
        entityId: String(existing._id),
      });

      await recordAuditLog(req, {
        action: 'MARK_AGENT_WITHDRAWAL_PAID',
        resourceType: 'Payout',
        resourceId: String(existing._id),
        summary: `Marked withdrawal paid for ${agent?.fullName ?? existing.agentId} (UTR ${utr})`,
      });
      sendSuccess(req, res, completed);
    } catch (err) {
      next(err);
    }
  },
);

superAdminErpExtRouter.post(
  '/payouts/withdrawals/:id/reject',
  requirePermission('settlements.manage'),
  async (req, res, next) => {
    try {
      const { reason } = z.object({ reason: z.string().trim().min(3).max(300) }).parse(req.body);
      const payoutId = String(req.params.id);
      if (!mongoose.Types.ObjectId.isValid(payoutId)) {
        throw new AppError('Invalid payout request id', 400, 'VALIDATION_ERROR');
      }
      const existing = await PayoutModel.findOneAndUpdate(
        { _id: payoutId, status: { $in: ['PENDING', 'PROCESSING'] } },
        {
          $set: {
            status: 'FAILED',
            rejectionReason: reason,
            updatedBy: toActorObjectId(req.principal?.userId),
          },
        },
        { new: true },
      ).lean();

      if (!existing) {
        throw new AppError('Pending/processing payout request not found', 409, 'INVALID_STATE');
      }

      // Atomically release claimed earnings back into the agent's withdrawable balance
      if (existing.carryForwardTransactionId) {
        const deletedCarry = await EarningTransactionModel.findOneAndDelete({
          _id: existing.carryForwardTransactionId,
          status: 'APPROVED',
          $or: [{ payoutId: null }, { payoutId: { $exists: false } }],
        }).lean();

        if (deletedCarry) {
          await EarningTransactionModel.updateMany(
            { payoutId: existing._id, status: 'APPROVED' },
            { $unset: { payoutId: 1 } },
          );
        } else {
          // Carry-forward credit was already claimed in a subsequent withdrawal; refund exact rejected amount cleanly
          await EarningTransactionModel.create({
            agentId: existing.agentId,
            bookingId: new mongoose.Types.ObjectId(),
            bookingNumber: `REVERSAL-${String(existing._id).slice(-6).toUpperCase()}`,
            baseFeePaise: existing.totalPaise,
            distanceFeePaise: 0,
            distanceKm: 0,
            incentivesPaise: 0,
            adjustmentsPaise: 0,
            totalPaise: existing.totalPaise,
            status: 'APPROVED',
            generatedAt: new Date(),
            approvedAt: new Date(),
            remarks: `Returned funds from rejected withdrawal (${reason})`,
          });
        }
      } else {
        await EarningTransactionModel.updateMany(
          { payoutId: existing._id, status: 'APPROVED' },
          { $unset: { payoutId: 1 } },
        );
      }

      const agent = await CollectionAgentModel.findById(existing.agentId).select('userId fullName').lean();
      await dispatchNotification({
        recipientUserId: agent?.userId ?? undefined,
        recipientPortalScope: 'agent',
        type: 'PAYOUT_REJECTED',
        title: 'Withdrawal Request Returned to Wallet',
        message: `₹${(existing.totalPaise / 100).toFixed(2)} withdrawal rejected (${reason}). Funds are back in your withdrawable balance.`,
        entityType: 'Payout',
        entityId: String(existing._id),
      });

      await recordAuditLog(req, {
        action: 'REJECT_AGENT_WITHDRAWAL',
        resourceType: 'Payout',
        resourceId: String(existing._id),
        summary: `Rejected withdrawal & released earnings for ${agent?.fullName ?? existing.agentId}: ${reason}`,
      });
      sendSuccess(req, res, existing);
    } catch (err) {
      next(err);
    }
  },
);

superAdminErpExtRouter.post(
  '/payouts/disburse-bonus',
  requirePermission('settlements.manage'),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          agentId: z.string().regex(/^[0-9a-fA-F]{24}$/),
          amountRupees: z.coerce.number().min(1).max(100000),
          remarks: z.string().trim().min(3).max(240),
          slipRef: z.string().trim().max(80).optional(),
        })
        .parse(req.body);

      const agent = await CollectionAgentModel.findById(body.agentId).lean();
      if (!agent) throw new AppError('Collection partner not found', 404, 'NOT_FOUND');

      const amountPaise = Math.round(body.amountRupees * 100);
      const refCode = `BONUS-${Date.now().toString().slice(-6)}`;
      const tx = await EarningTransactionModel.create({
        agentId: agent._id,
        bookingId: new mongoose.Types.ObjectId(),
        bookingNumber: body.slipRef ? `${refCode} (${body.slipRef})` : refCode,
        baseFeePaise: 0,
        distanceFeePaise: 0,
        distanceKm: 0,
        incentivesPaise: amountPaise,
        adjustmentsPaise: 0,
        totalPaise: amountPaise,
        status: 'APPROVED',
        generatedAt: new Date(),
        approvedAt: new Date(),
        remarks: body.remarks,
      });

      await dispatchNotification({
        recipientUserId: agent.userId ?? undefined,
        recipientPortalScope: 'agent',
        type: 'WALLET_BONUS_CREDITED',
        title: `Wallet Bonus Credited (+₹${body.amountRupees})`,
        message: `${body.remarks}${body.slipRef ? ` • Ref: ${body.slipRef}` : ''}`,
        entityType: 'EarningTransaction',
        entityId: String(tx._id),
      });

      await recordAuditLog(req, {
        action: 'DISBURSE_AGENT_BONUS',
        resourceType: 'EarningTransaction',
        resourceId: String(tx._id),
        summary: `Credited ₹${body.amountRupees} cashback/bonus to ${agent.fullName}: ${body.remarks}`,
      });
      sendSuccess(req, res, tx, 201);
    } catch (err) {
      next(err);
    }
  },
);

/* -------------------------------------------------------------------------- */
/* 2. Compensation Rules, Pricing Slabs, Rewards Ledger & Coupons             */
/* -------------------------------------------------------------------------- */

superAdminErpExtRouter.patch(
  '/compensation-rules/active',
  requirePermission('settings.manage'),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          name: z.string().trim().min(2).max(120).optional(),
          baseFeePaise: z.coerce.number().int().min(0),
          perKmPaise: z.coerce.number().int().min(0),
          minDistanceKm: z.coerce.number().min(0).default(0),
          cancellationCompensationPaise: z.coerce.number().int().min(0).default(5000),
          sampleOnlyFeePaise: z.coerce.number().int().min(0).optional(),
          leadCommissionPaise: z.coerce.number().int().min(0).optional(),
          minWithdrawalPaise: z.coerce.number().int().min(0).optional(),
          dailyCollectionTarget: z.coerce.number().int().min(1).optional(),
          dispatchPoolTimerMinutes: z.coerce.number().int().min(1).optional(),
          tierPolicies: z
            .object({
              goldTarget180d: z.coerce.number().int().min(1).default(100),
              goldReward: z.string().trim().default('₹30L Term Insurance + ₹1,000 Recharge + Silver Coins + ₹100 Bonus'),
              goldCountsSampleOnly: z.boolean().optional(),
              silverTarget90d: z.coerce.number().int().min(1).default(125),
              silverReward: z.string().trim().default('₹10L Insurance Cover + ₹1,000 Recharge + Silver Coins'),
              leadTarget: z.coerce.number().int().min(1).default(10),
              leadReward: z.string().trim().default('25% / Instant Cashback Commission to Wallet'),
            })
            .optional(),
        })
        .parse(req.body);

      const updated = await mongoose.connection.transaction(async session=>{
 const now=new Date();
 const old=await CompensationRuleModel.findOne({isActive:true}).sort({effectiveFrom:-1}).session(session);
 const snapshot=old?.toObject();
 const next=new CompensationRuleModel({...snapshot,_id:new mongoose.Types.ObjectId(),__v:0,createdAt:now,updatedAt:now,
 ...body,name:body.name??old?.name??'Standard Doorstep Phlebotomy Payout Policy',updatedBy:req.principal?.email,
 isActive:true,effectiveFrom:now,effectiveTo:undefined});
 await CompensationRuleModel.updateMany({isActive:true},{$set:{isActive:false,effectiveTo:now}},{session});
 return next.save({session});
 });

      await recordAuditLog(req, {
        action: 'UPDATE_COMPENSATION_RULE',
        resourceType: 'CompensationRule',
        resourceId: String(updated._id),
        summary: `Updated phlebo payout policy (base=${body.baseFeePaise}p, perKm=${body.perKmPaise}p)`,
      });
      sendSuccess(req, res, updated);
    } catch (err) {
      next(err);
    }
  },
);

function assertValidObjectId(id: string | string[] | undefined, label = 'Resource'): string {
  const normalized = Array.isArray(id) ? id[0] : id;
  if (!normalized || !mongoose.Types.ObjectId.isValid(normalized)) {
    throw new AppError(`Invalid ${label} id`, 400, 'VALIDATION_ERROR');
  }
  return normalized;
}

superAdminErpExtRouter.patch(
  '/pricing-slabs/:id',
  requirePermission('settings.manage'),
  async (req, res, next) => {
    try {
      const id = assertValidObjectId(req.params.id, 'pricing slab');
      const body = z
        .object({
          name: z.string().trim().min(2).optional(),
          scope: z.enum(['GLOBAL', 'STATE', 'CITY', 'LABORATORY']).optional(),
          regionValue: z.string().trim().optional(),
          markupPaise: z.coerce.number().int().min(0).optional(),
          commissionBps: z.coerce.number().int().min(0).max(5000).optional(),
          collectionChargePaise: z.coerce.number().int().min(0).optional(),
          phleboPayoutPaise: z.coerce.number().int().min(0).optional(),
          isActive: z.boolean().optional(),
        })
        .parse(req.body);

      const updated = await PricingRuleModel.findByIdAndUpdate(
        id,
        { $set: body },
        { new: true },
      ).lean();
      if (!updated) throw new AppError('Pricing rule not found', 404, 'NOT_FOUND');

      await recordAuditLog(req, {
        action: 'UPDATE_PRICING_SLAB',
        resourceType: 'PricingRule',
        resourceId: String(updated._id),
        summary: `Updated pricing rule ${updated.name}`,
      });
      sendSuccess(req, res, updated);
    } catch (err) {
      next(err);
    }
  },
);

superAdminErpExtRouter.delete(
  '/pricing-slabs/:id',
  requirePermission('settings.manage'),
  async (req, res, next) => {
    try {
      const id = assertValidObjectId(req.params.id, 'pricing slab');
      const deleted = await PricingRuleModel.findByIdAndDelete(id).lean();
      if (!deleted) throw new AppError('Pricing rule not found', 404, 'NOT_FOUND');
      await recordAuditLog(req, {
        action: 'DELETE_PRICING_SLAB',
        resourceType: 'PricingRule',
        resourceId: String(id),
        summary: `Deleted pricing rule ${deleted.name}`,
      });
      sendSuccess(req, res, { deleted: true });
    } catch (err) {
      next(err);
    }
  },
);

superAdminErpExtRouter.post(
  '/rewards',
  requirePermission('settings.manage'),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          customerName: z.string().trim().min(2).max(120),
          type: z.enum(['REWARD_POINTS', 'REFERRAL_CREDIT', 'GIFT_VOUCHER', 'ADJUSTMENT']),
          amountPaise: z.coerce.number().int().min(0),
          points: z.coerce.number().int().min(0).default(0),
          reason: z.string().trim().min(3).max(240),
        })
        .parse(req.body);

      const created = await RewardLedgerModel.create({
        ...body,
        entryCode: `RWD-${Date.now().toString().slice(-6)}`,
        createdBy: req.principal?.email ?? 'super-admin',
      });
      await recordAuditLog(req, {
        action: 'CREATE_REWARD_ENTRY',
        resourceType: 'RewardLedger',
        resourceId: String(created._id),
        summary: `Created reward ${created.entryCode} (${created.type}) for ${created.customerName}`,
      });
      sendSuccess(req, res, created, 201);
    } catch (err) {
      next(err);
    }
  },
);

superAdminErpExtRouter.patch(
  '/coupons/:id',
  requirePermission('settings.manage'),
  async (req, res, next) => {
    try {
      const id = assertValidObjectId(req.params.id, 'coupon');
      const body = z.object({ isActive: z.boolean() }).parse(req.body);
      const updated = await CouponModel.findByIdAndUpdate(
        id,
        { $set: body },
        { new: true },
      ).lean();
      if (!updated) throw new AppError('Coupon not found', 404, 'NOT_FOUND');
      await recordAuditLog(req, {
        action: 'TOGGLE_COUPON',
        resourceType: 'Coupon',
        resourceId: String(updated._id),
        summary: `Coupon ${updated.code} isActive=${body.isActive}`,
      });
      sendSuccess(req, res, updated);
    } catch (err) {
      next(err);
    }
  },
);

superAdminErpExtRouter.delete(
  '/coupons/:id',
  requirePermission('settings.manage'),
  async (req, res, next) => {
    try {
      const id = assertValidObjectId(req.params.id, 'coupon');
      const deleted = await CouponModel.findByIdAndDelete(id).lean();
      if (!deleted) throw new AppError('Coupon not found', 404, 'NOT_FOUND');
      await recordAuditLog(req, {
        action: 'DELETE_COUPON',
        resourceType: 'Coupon',
        resourceId: String(id),
        summary: `Deleted coupon ${deleted.code}`,
      });
      sendSuccess(req, res, { deleted: true });
    } catch (err) {
      next(err);
    }
  },
);

/* -------------------------------------------------------------------------- */
/* 3. Website CMS: Sliders, Testimonials & Health News Blogs                  */
/* -------------------------------------------------------------------------- */

export interface HeroSliderCmsItem {
  id: string;
  order: number;
  tag: string;
  heading: string;
  description: string;
  ctaLabel: string;
  ctaHref: string;
  imageUrl: string;
  isActive: boolean;
}

const HERO_SLIDERS_DOC_KEY = 'homepage-sliders';

superAdminErpExtRouter.get(
  '/cms/sliders',
  requirePermission('settings.manage'),
  async (req, res, next) => {
    try {
      const doc = await ContentDocumentModel.findOne({ key: HERO_SLIDERS_DOC_KEY }).lean();
      if (!doc?.draftVersion) {
        sendSuccess(req, res, []);
        return;
      }
      const ver = await ContentVersionModel.findById(doc.draftVersion).lean();
      const parsed = ver?.content ? (JSON.parse(ver.content) as HeroSliderCmsItem[]) : [];
      sendSuccess(req, res, parsed);
    } catch (err) {
      next(err);
    }
  },
);

const saveSlidersHandler: RequestHandler = async (req, res, next) => {
  try {
    const items = z
      .array(
        z.object({
          id: z.string().min(1),
          order: z.coerce.number().int().min(1),
          tag: z.string().trim().min(1),
          heading: z.string().trim().min(2),
          description: z.string().trim().min(2),
          ctaLabel: z.string().trim().min(1),
          ctaHref: z.string().trim().regex(/^\/(?![\/\\])/),
          imageUrl: z.string().trim().default(''),
          isActive: z.boolean().default(true),
        }),
      )
      .parse(req.body);

    let doc = await ContentDocumentModel.findOne({ key: HERO_SLIDERS_DOC_KEY });
    if (!doc) {
      doc = await ContentDocumentModel.create({
        key: HERO_SLIDERS_DOC_KEY,
        slug: HERO_SLIDERS_DOC_KEY,
        title: 'Homepage Hero Sliders',
        type: 'PAGE_SECTION',
        language: 'en',
        createdBy: req.principal?.email,
        updatedBy: req.principal?.email,
      });
    }

    const latest = await ContentVersionModel.findOne({ document: doc._id })
      .sort({ versionNumber: -1 })
      .lean();
    const nextNum = (latest?.versionNumber ?? 0) + 1;
    const version = await ContentVersionModel.create({
      document: doc._id,
      versionNumber: nextNum,
      content: JSON.stringify(items),
      contentFormat: 'json',
      effectiveDate: new Date(),
      changeSummary: 'Updated homepage hero sliders',
      createdBy: req.principal?.email,
      publishedBy: req.principal?.email,
      publishedAt: new Date(),
      isPublishedSnapshot: true,
    });

    doc.draftVersion = version._id;
    doc.publishedVersion = version._id;
    doc.updatedBy = req.principal?.email;
    await doc.save();

    await recordAuditLog(req, {
      action: 'UPDATE_WEBSITE_SLIDERS',
      resourceType: 'ContentDocument',
      resourceId: String(doc._id),
      summary: `Saved & published ${items.length} homepage slider(s)`,
    });
    emitSyncEvent('catalog:updated', { type: 'sliders' });
    sendSuccess(req, res, items);
  } catch (err) {
    next(err);
  }
};

superAdminErpExtRouter.put('/cms/sliders', requirePermission('settings.manage'), saveSlidersHandler);
superAdminErpExtRouter.patch('/cms/sliders', requirePermission('settings.manage'), saveSlidersHandler);

superAdminErpExtRouter.post(
  '/cms/testimonials',
  requirePermission('settings.manage'),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          displayName: z.string().trim().min(2).max(100),
          city: z.string().trim().default('Ahmedabad'),
          state: z.string().trim().default('Gujarat'),
          rating: z.coerce.number().int().min(1).max(5).default(5),
          comment: z.string().trim().min(5).max(600),
          moderationStatus: z.enum(['APPROVED', 'PENDING', 'REJECTED']).default('APPROVED'),
        })
        .parse(req.body);

      const created = await CustomerReviewModel.create({
        ...body,
        reviewTarget: 'PLATFORM',
        verifiedBooking: true,
        consentToPublicDisplay: true,
        moderatedBy: req.principal?.email,
        moderatedAt: new Date(),
        isDevSeed: false,
      });

      await recordAuditLog(req, {
        action: 'CREATE_TESTIMONIAL',
        resourceType: 'CustomerReview',
        resourceId: String(created._id),
        summary: `Created website testimonial by ${created.displayName}`,
      });
      emitSyncEvent('catalog:updated', { type: 'reviews' });
      sendSuccess(req, res, created, 201);
    } catch (err) {
      next(err);
    }
  },
);

superAdminErpExtRouter.delete(
  '/cms/testimonials/:id',
  requirePermission('settings.manage'),
  async (req, res, next) => {
    try {
      const id = assertValidObjectId(req.params.id, 'testimonial');
      const deleted = await CustomerReviewModel.findByIdAndDelete(id).lean();
      if (!deleted) throw new AppError('Testimonial not found', 404, 'NOT_FOUND');
      await recordAuditLog(req, {
        action: 'DELETE_TESTIMONIAL',
        resourceType: 'CustomerReview',
        resourceId: String(id),
        summary: `Removed testimonial by ${deleted.displayName}`,
      });
      emitSyncEvent('catalog:updated', { type: 'reviews' });
      sendSuccess(req, res, { deleted: true });
    } catch (err) {
      next(err);
    }
  },
);

superAdminErpExtRouter.get(
  '/cms/blogs',
  requirePermission('settings.manage'),
  async (_req, res, next) => {
    try {
      const docs = await ContentDocumentModel.find({
        key: { $regex: /^blog-/ },archivedAt:null,
      })
        .sort({ updatedAt: -1 })
        .lean();

      const versionIds = docs
        .map((d) => d.draftVersion ?? d.publishedVersion)
        .filter((id): id is mongoose.Types.ObjectId => Boolean(id));
      const versions = await ContentVersionModel.find({ _id: { $in: versionIds } }).lean();
      const vMap = new Map(versions.map((v) => [String(v._id), v]));

      const items = docs.map((d) => {
        const ver = vMap.get(String(d.draftVersion ?? d.publishedVersion));
        const meta = (ver?.meta ?? {}) as Record<string, unknown>;
        return {
          _id: String(d._id),
          key: d.key,
          slug: d.slug,
          title: d.title,
          category: String(meta.category ?? 'Preventive Health'),
          author: String(meta.author ?? 'Pathline Clinical Editorial'),
          summary: String(meta.summary ?? ''),
          content: ver?.content ?? '',
          status: d.publishedVersion ? 'PUBLISHED' : 'DRAFT',
          updatedAt: d.updatedAt,
        };
      });
      sendSuccess(_req, res, items);
    } catch (err) {
      next(err);
    }
  },
);

superAdminErpExtRouter.post(
  '/cms/blogs',
  requirePermission('settings.manage'),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          title: z.string().trim().min(4).max(200),
          category: z.string().trim().min(2).default('Preventive Health'),
          author: z.string().trim().min(2).default('Pathline Clinical Editorial'),
          summary: z.string().trim().min(4).max(500),
          content: z.string().trim().min(10),
          publish: z.boolean().default(true),
        })
        .parse(req.body);

      const baseSlug = slugify(body.title);
      const key = `blog-${baseSlug}-${Date.now().toString().slice(-4)}`;
      const doc = await ContentDocumentModel.create({
        key,
        slug: key,
        title: body.title,
        type: 'PAGE_SECTION',
        language: 'en',
        createdBy: req.principal?.email,
        updatedBy: req.principal?.email,
      });

      const version = await ContentVersionModel.create({
        document: doc._id,
        versionNumber: 1,
        content: sanitizeCmsHtml(body.content),
        contentFormat: 'html',
        effectiveDate: new Date(),
        meta: { category: body.category, author: body.author, summary: body.summary },
        createdBy: req.principal?.email,
        ...(body.publish ? { publishedBy: req.principal?.email, publishedAt: new Date() } : {}),
        isPublishedSnapshot: body.publish,
      });

      doc.draftVersion = version._id;
      if (body.publish) doc.publishedVersion = version._id;
      await doc.save();

      await recordAuditLog(req, {
        action: 'CREATE_BLOG_ARTICLE',
        resourceType: 'ContentDocument',
        resourceId: String(doc._id),
        summary: `Published health blog article: ${doc.title}`,
      });
      sendSuccess(req, res, { _id: String(doc._id), key: doc.key, title: doc.title }, 201);
    } catch (err) {
      next(err);
    }
  },
);

superAdminErpExtRouter.delete(
  '/cms/blogs/:id',
  requirePermission('settings.manage'),
  async (req, res, next) => {
    try {
      const id = assertValidObjectId(req.params.id, 'blog article');
      const doc = await ContentDocumentModel.findOneAndUpdate({_id:id,key:/^blog-/,type:'PAGE_SECTION'},{$set:{archivedAt:new Date()}}).lean();
      if (!doc) throw new AppError('Article not found', 404, 'NOT_FOUND');

      await recordAuditLog(req, {
        action: 'DELETE_BLOG_ARTICLE',
        resourceType: 'ContentDocument',
        resourceId: String(id),
        summary: `Deleted health blog article: ${doc.title}`,
      });
      sendSuccess(req, res, { deleted: true });
    } catch (err) {
      next(err);
    }
  },
);
