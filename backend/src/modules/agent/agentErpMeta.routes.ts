import { Router, type Router as RouterType } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { UserModel } from '../../models/User.js';
import { CollectionAgentModel } from '../../models/Partner.js';
import { CollectionPartnerApplicationModel } from '../../models/CollectionOnboarding.js';
import { BookingModel } from '../../models/Operations.js';
import { RewardLedgerModel, TroubleshootingArticleModel } from '../../models/ControlTower.js';
import { CompensationRuleModel } from '../../models/Earnings.js';
import { AppError } from '../../middleware/errorHandler.js';
import { recordAuditLog } from '../../middleware/auth.js';
import {
  computeAgentMilestoneTiers,
  getAgentPortalRuntimeConfig,
  getConfiguredSopDocuments,
} from '../../services/agentConfigService.js';
import {
  getAgentWalletSummary,
  requestAgentWithdrawal,
} from '../../services/earningsService.js';
import { dispatchNotification } from '../../services/notificationService.js';
import { sendSuccess } from '../../utils/response.js';
import { emitSyncEvent } from '../../sockets/realtime.js';
import {
  DELIVERED_TO_LAB_STATUSES,
  getAgentPrincipal,
} from './agentAuthContext.js';

export const agentErpMetaRouter: RouterType = Router();

const withdrawalRequestSchema = z.object({
  method: z.enum(['UPI', 'BANK_TRANSFER']),
  amountPaise: z.number().int().positive().optional(),
  upiId: z.string().trim().max(120).optional(),
  accountNumber: z.string().trim().min(6).max(24).optional(),
  ifscCode: z.string().trim().max(20).optional(),
  accountHolderName: z.string().trim().max(120).optional(),
});

const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().email().max(160).optional(),
  experienceYears: z.number().min(0).max(60).optional(),
  languagesKnown: z.array(z.string().trim().min(1).max(40)).max(12).optional(),
  residentialAddress: z.string().trim().max(400).optional(),
  vehicleType: z.string().trim().max(60).optional(),
  vehicleNumber: z.string().trim().max(40).optional(),
  payoutAccount: z
    .object({
      mode: z.enum(['UPI', 'BANK']),
      upiId: z.string().trim().max(120).optional(),
      bankName: z.string().trim().max(120).optional(),
      accountHolderName: z.string().trim().max(120).optional(),
      accountNumber: z.string().trim().max(24).optional(),
      ifscCode: z.string().trim().toUpperCase().max(20).optional(),
    })
    .optional(),
});

function maskAccountNumber(raw?: string): string | undefined {
  if (!raw) return undefined;
  const digits = raw.replace(/\s+/g, '');
  if (digits.length <= 4) return digits;
  return `•••• ${digits.slice(-4)}`;
}

const DEFAULT_SOP_MANUALS = [
  {
    id: 'sop-collection-manual',
    title: 'Standard Sample Collection Manual & Operational Guidelines',
    category: 'SOP Manual',
    description:
      'Step-by-step protocol covering doorstep verification PIN, vacutainer tube order of draw, barcode sealing, cold-chain gel packs, and Lab CoC handover.',
    updatedAt: 'Pathline Clinical QC v2.6',
    highlights: [
      'Always verify the 4-digit Customer Collection PIN inside the app before opening sterile supplies.',
      'Order of draw: Citrate (Light Blue) -> Clot/SST (Red/Yellow) -> Heparin -> EDTA (Lavender) -> Fluoride (Grey).',
      'Gently invert EDTA and Citrate tubes 8–10 times immediately; never shake.',
      'Attach unique barcoded label on the tube body prior to sealing in the 2°C–8°C secondary pouch.',
    ],
  },
  {
    id: 'sop-awards-policy',
    title: 'Awards, Rewards, Cashback & Benefit Policy',
    category: 'Awards & Incentives Policy',
    description:
      'Official eligibility criteria and benefit breakdown across Gold Champion, Silver Specialist, and Business Catalyst milestones.',
    updatedAt: 'Pathline Partner Operations',
    highlights: [
      'Gold Champion Tier: Complete 100 Lead + Self-Collect deliveries in 180 days to unlock ₹30L Term Insurance & bonus rates.',
      'Silver Specialist Tier: Achieve 125 doorstep deliveries in 90 days for ₹10L cover, streak recharge & Silver Coin rewards.',
      'Business Catalyst: Submit 10 verified Lead-Only orders collected by pool partners for instant referral credits.',
    ],
  },
];

const CURATED_FIELD_GUIDES = [
  {
    id: 'guide-difficult-venipuncture',
    title: 'Difficult Venipuncture',
    category: 'Phlebotomy Technique',
    season: 'ALL' as const,
    summary:
      'Use warm compress for 3–5 mins to dilate veins. Always use appropriate gauge butterfly needles for geriatric and pediatric patients.',
    steps: [
      'Inspect antecubital fossa of both arms carefully before tourniquet placement.',
      'Apply tourniquet 3–4 inches above puncture site for no longer than 60 seconds.',
      'Hydrate patient lightly with plain water if permitted by non-fasting test criteria.',
    ],
  },
  {
    id: 'guide-cold-chain',
    title: 'Cold Chain Maintenance',
    category: 'Cold Chain Management',
    season: 'ALL' as const,
    summary:
      'Keep EDTA & Serum gel tubes in 2°C to 8°C gel pack carriers. Never freeze whole blood samples directly against ice.',
    steps: [
      'Place tubes inside leak-proof secondary biohazard sleeves.',
      'Insert protective foam/bubble divider between gel ice pack and tubes.',
    ],
  },
  {
    id: 'guide-otp-missing',
    title: 'Patient PIN Not Received / Unavailable',
    category: 'Verification & Logistics',
    season: 'ALL' as const,
    summary:
      'Ask patient to open booking tracker in Pathline app to reveal permanent 4-digit PIN, or contact Operations Support Desk for supervised exception.',
    steps: [
      'Tap "Mark Arrived" at doorstep so the patient booking tracker unlocks the PIN reveal button.',
      'Never ask for or store a customer’s permanent PIN after leaving the visit.',
    ],
  },
  {
    id: 'guide-summer-cold-chain',
    title: 'Summer Cold Chain Protocol (2°C – 8°C)',
    category: 'Cold Chain Management',
    season: 'SUMMER' as const,
    summary:
      'Use pre-conditioned gel ice packs in the insulated carrier bag. Never expose tubes to direct sunlight or parked vehicle trunks above 40°C. Transport to lab within 90 mins.',
    steps: [
      'Pre-chill gel packs overnight at -18°C and wrap in insulated liner.',
      'Log drop-off temperature inside the Lab Handover CoC form.',
    ],
  },
  {
    id: 'guide-winter-hemolysis',
    title: 'Winter Anti-Hemolysis Protocol',
    category: 'Sample Preservation',
    season: 'WINTER' as const,
    summary:
      'Protect whole blood samples from sub-10°C cooling which triggers hemolysis. Invert EDTA tubes gently 8–10 times before placing inside carrier.',
    steps: [
      'Allow antiseptic alcohol swab to air dry 30 seconds before needle entry.',
      'Avoid pulling plunger forcefully when using syringe transfer.',
    ],
  },
  {
    id: 'guide-centrifugation-prep',
    title: 'Centrifugation & Serum Separation Timing',
    category: 'Biochemistry Preparation',
    season: 'ALL' as const,
    summary:
      'Keep Red-top Plain / Yellow SST Clot Activator tubes upright for 20–30 minutes for complete clot retraction before transit vibration or spinning.',
    steps: [
      'Place SST tubes vertically in rack slot inside carrier box during transit.',
      'Hand over to lab within critical clot window for biochemistry accuracy.',
    ],
  },
];

const CURATED_FAQS = [
  {
    id: 'faq-tube-colors',
    category: 'Sample Collection & Vials',
    question: 'Which vacuum tube (vial) color code is used for which test?',
    answer:
      'Lavender/Purple (EDTA): CBC, ESR, HbA1c, Blood Group (invert gently 8-10 times). Red/Yellow SST (Clot Activator): LFT, KFT, Lipid, Thyroid, Vitamin D/B12 (keep upright 20 mins). Grey (Sodium Fluoride): Fasting/PP Glucose. Light Blue (Sodium Citrate): PT-INR, D-Dimer (exact 9:1 fill mark mandatory). Sterile Container: Urine/Stool.',
  },
  {
    id: 'faq-payouts',
    category: 'Wallet & Payouts',
    question: 'When and how do I receive my delivery payouts and withdraw wallet credits?',
    answer:
      'Once the receiving Laboratory confirms QC acceptance on a delivered specimen, earnings credit to your ledger automatically. Approved credits move into your Withdrawable Wallet Balance and can be requested to your verified Bank Account or UPI ID under Earnings & Payouts once your balance meets the minimum withdrawal threshold.',
  },
  {
    id: 'faq-withdrawal-processing',
    category: 'Wallet & Payouts',
    question: 'How are withdrawal requests processed and what happens if a request is rejected?',
    answer:
      'When you submit a withdrawal request, the requested amount is atomically reserved from your withdrawable balance until Operations settles it via UPI or Bank Transfer with a UTR reference. If a request is rejected, reserved funds are automatically restored to your withdrawable balance.',
  },
  {
    id: 'faq-milestones',
    category: 'Wallet & Payouts',
    question: 'How do the 3-Tier Milestone Bonuses & Awards work?',
    answer:
      'Qualifying lab-delivered orders automatically increment your relevant tier: Business & Sample Collection orders count toward Gold Champion, doorstep collections count toward Silver Specialist, and Lead-Only orders completed by pool partners count toward Business Catalyst.',
  },
  {
    id: 'faq-patient-unavailable',
    category: 'Patient Interaction',
    question: 'What if the patient is not at home or does not answer calls?',
    answer:
      'Attempt 2 calls within 10 minutes via your Dispatch helpline, document arrival timestamp, and mark Collection Failed with reason "Patient Unavailable" so Admin Operations can reschedule cleanly.',
  },
  {
    id: 'faq-fasting-violated',
    category: 'Patient Interaction',
    question: 'What should I do if the patient did not fast for a Fasting Test?',
    answer:
      'Do not draw fasting-sensitive biochemistry (Fasting Blood Sugar, Lipid Profile) if the patient ate within the mandatory 8-12 hour window unless non-fasting panel approval is confirmed. Record reason via Collection Failed or note Fasting Violated.',
  },
  {
    id: 'faq-otp-verification',
    category: 'Patient Interaction',
    question: 'What if the patient has not received or cannot find their 4-digit Collection PIN?',
    answer:
      'Tap "Mark Arrived" at the patient doorstep so their Pathline booking tracker unlocks the permanent 4-digit PIN reveal. If the patient still cannot access it, raise a priority ticket under Live Support Desk or call Operations Helpline.',
  },
  {
    id: 'faq-barcode-issues',
    category: 'Sample Collection & Vials',
    question: 'What should I do if a vacutainer barcode fails to scan or gets damaged?',
    answer:
      'Use a fresh barcoded tube before sealing, enter the printed unique barcode ID manually in Step 4 of the Assignment Execution workflow, and ensure no duplicate barcode is reused across bookings.',
  },
  {
    id: 'faq-cold-chain',
    category: 'Sample Collection & Vials',
    question: 'How should blood samples be stored and transported inside the cold-chain bag?',
    answer:
      'Store sealed barcoded vacutainers upright in the insulated rack between 2°C and 8°C using conditioned gel packs wrapped in foam separators—never allow direct ice contact. Start Lab Transit immediately after collection.',
  },
  {
    id: 'faq-lab-handover',
    category: 'Sample Collection & Vials',
    question: 'How do I complete the Laboratory Handover (Chain of Custody)?',
    answer:
      'At the partner laboratory, open Lab Handover (CoC) from Patient Queue or Assignment Execution, confirm seal intactness and 2°C-8°C cold-chain condition, record the receiver name and optional staff ID, capture the digital receiver signature, and submit.',
  },
  {
    id: 'faq-on-spot-booking',
    category: 'Bookings & App',
    question: 'How do I register on-spot or referral bookings for a patient?',
    answer:
      'Open Register & Book Order from Field Operations, search & pick tests/packages, choose "Business & Sample Collection (Assigned to Me)", "Sample Collection Only", or "Business Generation Only (Pool)", then select an available 1-hour time slot.',
  },
  {
    id: 'faq-cancel-reschedule',
    category: 'Bookings & App',
    question: 'How do booking cancellations, rescheduling, and connectivity issues work?',
    answer:
      'If a patient requests cancellation or rescheduling at the doorstep, record Collection Failed with the structured reason so Operations can reschedule. If GPS or network connectivity drops briefly, verify connectivity, tap Sync GPS Now in Route Planner, or contact Operations Support Desk.',
  },
];

agentErpMetaRouter.post('/earnings/withdraw', async (req, res, next) => {
  try {
    const principal = getAgentPrincipal(req);
    const body = withdrawalRequestSchema.parse(req.body);

    const [agent, wallet, runtimeConfig] = await Promise.all([
      CollectionAgentModel.findById(principal.agentId).lean(),
      getAgentWalletSummary(principal.agentId),
      getAgentPortalRuntimeConfig(),
    ]);
    if (!agent) throw new AppError('Agent profile not found', 404, 'NOT_FOUND');

    const minWithdrawalPaise = runtimeConfig.minWithdrawalPaise;
    if (wallet.withdrawablePaise < minWithdrawalPaise) {
      throw new AppError(
        `Available balance (₹${(wallet.withdrawablePaise / 100).toFixed(2)}) is below the minimum withdrawal threshold of ₹${(minWithdrawalPaise / 100).toFixed(2)}.`,
        400,
        'BELOW_MIN_WITHDRAWAL',
      );
    }

    const requestedPaise = body.amountPaise ?? wallet.withdrawablePaise;
    if (requestedPaise < minWithdrawalPaise) {
      throw new AppError(
        `Minimum withdrawal amount is ₹${(minWithdrawalPaise / 100).toFixed(2)}.`,
        400,
        'BELOW_MIN_WITHDRAWAL',
      );
    }
    if (requestedPaise > wallet.withdrawablePaise) {
      throw new AppError(
        'Requested withdrawal amount exceeds your available withdrawable balance.',
        409,
        'INSUFFICIENT_BALANCE',
      );
    }

    let destinationMasked = '';
    if (body.method === 'UPI') {
      const upi = body.upiId?.trim() || agent.payoutAccount?.upiId;
      if (!upi || !upi.includes('@')) {
        throw new AppError('Valid UPI ID is required for UPI withdrawal.', 400, 'UPI_REQUIRED');
      }
      destinationMasked = upi;
    } else {
      const masked =
        maskAccountNumber(body.accountNumber) || agent.payoutAccount?.accountNumberMasked;
      const ifsc = body.ifscCode?.trim().toUpperCase() || agent.payoutAccount?.ifscCode;
      if (!masked || !ifsc) {
        throw new AppError(
          'Bank account and IFSC code are required for bank withdrawal.',
          400,
          'BANK_DETAILS_REQUIRED',
        );
      }
      destinationMasked = `${masked} (${ifsc})`;
    }

    const payout = await requestAgentWithdrawal({
      agentId: principal.agentId,
      requestedByUserId: principal.userId,
      method: body.method,
      destinationMasked,
      amountPaise: requestedPaise,
    });

    if (!payout) {
      throw new AppError(
        'No approved withdrawable wallet balance available yet.',
        409,
        'NO_WITHDRAWABLE_BALANCE',
      );
    }

    await recordAuditLog(req, {
      action: 'AGENT_WITHDRAWAL_REQUESTED',
      resourceType: 'Payout',
      resourceId: String(payout._id),
      summary: `Agent requested withdrawal of ₹${(payout.totalPaise / 100).toFixed(2)} via ${body.method}`,
    });

    await dispatchNotification({
      recipientPortalScope: 'admin',
      type: 'AGENT_WITHDRAWAL_REQUEST',
      title: `Withdrawal Request: ${principal.fullName}`,
      message: `${principal.fullName} requested ₹${(payout.totalPaise / 100).toFixed(2)} via ${body.method} (${destinationMasked}).`,
      entityType: 'Payout',
      entityId: String(payout._id),
    }).catch(() => undefined);

    emitSyncEvent('notification:new', {
      type: 'WITHDRAWAL_REQUEST',
      agentId: principal.agentId,
    }, { agentId: principal.agentId });

    sendSuccess(req, res, payout, 201);
  } catch (err) {
    next(err);
  }
});

agentErpMetaRouter.get('/awards', async (req, res, next) => {
  try {
    const principal = getAgentPrincipal(req);
    const agentObjId = new mongoose.Types.ObjectId(principal.agentId);

    const [bookings, personalRewards, wallet, runtimeConfig] = await Promise.all([
      BookingModel.find({
        $or: [{ assignedAgentId: agentObjId }, { createdByAgentId: agentObjId }],
      })
        .select('assignedAgentId createdByAgentId leadSource status updatedAt createdAt')
        .lean(),
      RewardLedgerModel.find({ customerName: principal.fullName })
        .sort({ createdAt: -1 })
        .limit(20)
        .lean(),
      getAgentWalletSummary(principal.agentId),
      getAgentPortalRuntimeConfig(),
    ]);

    const { tiers, activeBannerTier } = computeAgentMilestoneTiers({
      agentId: principal.agentId,
      bookings,
      deliveredStatuses: DELIVERED_TO_LAB_STATUSES,
      runtimeConfig,
    });

    sendSuccess(req, res, {
      walletBalancePaise: wallet.walletBalancePaise,
      tiers,
      activeBannerTier,
      personalRewards: personalRewards.map((rw) => ({
        ...rw,
        status: 'ISSUED',
      })),
    });
  } catch (err) {
    next(err);
  }
});

agentErpMetaRouter.get('/documents', async (req, res, next) => {
  try {
    const [dbArticles, sopData] = await Promise.all([
      TroubleshootingArticleModel.find({ published: true })
        .sort({ displayOrder: 1, createdAt: -1 })
        .lean(),
      getConfiguredSopDocuments(),
    ]);

    const mappedDb = dbArticles.map((art) => {
      const lower = `${art.title} ${art.category} ${art.summary}`.toLowerCase();
      const computedSeason: 'ALL' | 'SUMMER' | 'WINTER' = lower.includes('summer')
        ? 'SUMMER'
        : lower.includes('winter') || lower.includes('hemolysis')
          ? 'WINTER'
          : 'ALL';
      const season =
        (art as { season?: 'ALL' | 'SUMMER' | 'WINTER' }).season ?? computedSeason;
      return {
        id: String(art._id),
        title: art.title,
        category: art.category,
        season,
        summary: art.summary,
        steps: art.steps ?? [],
        approvalStatus: 'APPROVED' as const,
        updatedAt: (art as { updatedAt?: Date }).updatedAt
          ? new Date((art as { updatedAt?: Date }).updatedAt!).toISOString()
          : undefined,
      };
    });

    const seenTitles = new Set(mappedDb.map((a) => a.title.toLowerCase()));
    const guides = [
      ...mappedDb,
      ...CURATED_FIELD_GUIDES.filter((g) => !seenTitles.has(g.title.toLowerCase())).map((g) => ({
        ...g,
        approvalStatus: 'APPROVED' as const,
        updatedAt: undefined,
      })),
    ];

    sendSuccess(req, res, {
      primarySopPdfUrl: sopData.primarySopPdfUrl,
      manuals: sopData.manuals,
      guides,
    });
  } catch (err) {
    next(err);
  }
});

agentErpMetaRouter.get('/faqs', async (_req, res, next) => {
  try {
    const runtimeConfig = await getAgentPortalRuntimeConfig();
    sendSuccess(res.req, res, {
      helplinePhone: runtimeConfig.supportPhone,
      whatsappNumber: runtimeConfig.supportWhatsapp,
      helplineLabel: runtimeConfig.supportAvailability,
      faqs: CURATED_FAQS,
    });
  } catch (err) {
    next(err);
  }
});

agentErpMetaRouter.patch('/profile', async (req, res, next) => {
  try {
    const principal = getAgentPrincipal(req);
    const body = profileUpdateSchema.parse(req.body);

    const userUpdate: Record<string, unknown> = {};
    const agentUpdate: Record<string, unknown> = {};

    if (body.fullName !== undefined) {
      userUpdate.fullName = body.fullName;
      agentUpdate.fullName = body.fullName;
    }
    if (body.email !== undefined) {
      const normalizedEmail = body.email.toLowerCase();
      const clash = await UserModel.findOne({
        email: normalizedEmail,
        _id: { $ne: principal.userId },
      })
        .select('_id')
        .lean();
      if (clash) {
        throw new AppError('Another account already uses this email address.', 409, 'EMAIL_IN_USE');
      }
      userUpdate.email = normalizedEmail;
    }
    if (body.experienceYears !== undefined) agentUpdate.experienceYears = body.experienceYears;
    if (body.languagesKnown !== undefined) agentUpdate.languagesKnown = body.languagesKnown;
    if (body.residentialAddress !== undefined) {
      agentUpdate.residentialAddress = body.residentialAddress;
    }
    if (body.vehicleType !== undefined) agentUpdate.vehicleType = body.vehicleType;
    if (body.vehicleNumber !== undefined) agentUpdate.vehicleNumber = body.vehicleNumber;
    if (body.payoutAccount !== undefined) {
      const masked = maskAccountNumber(body.payoutAccount.accountNumber);
      const existing = await CollectionAgentModel.findById(principal.agentId)
        .select('payoutAccount')
        .lean();
      agentUpdate.payoutAccount = {
        mode: body.payoutAccount.mode,
        upiId: body.payoutAccount.upiId ?? existing?.payoutAccount?.upiId,
        bankName: body.payoutAccount.bankName ?? existing?.payoutAccount?.bankName,
        accountHolderName:
          body.payoutAccount.accountHolderName ?? existing?.payoutAccount?.accountHolderName,
        accountNumberMasked: masked ?? existing?.payoutAccount?.accountNumberMasked,
        ifscCode: body.payoutAccount.ifscCode ?? existing?.payoutAccount?.ifscCode,
      };
    }

    const [updatedUser, updatedAgent, onboardingApp] = await Promise.all([
      Object.keys(userUpdate).length > 0
        ? UserModel.findByIdAndUpdate(
            principal.userId,
            { $set: userUpdate },
            { new: true },
          )
            .select('-passwordHash -mfaSecret')
            .lean()
        : UserModel.findById(principal.userId).select('-passwordHash -mfaSecret').lean(),
      Object.keys(agentUpdate).length > 0
        ? CollectionAgentModel.findByIdAndUpdate(
            principal.agentId,
            { $set: agentUpdate },
            { new: true },
          ).lean()
        : CollectionAgentModel.findById(principal.agentId).lean(),
      CollectionPartnerApplicationModel.findOne({ linkedAgentId: principal.agentId })
        .select('applicationReference status documents kycStatus reviewNotes')
        .lean(),
    ]);

    await recordAuditLog(req, {
      action: 'AGENT_PROFILE_UPDATED',
      resourceType: 'CollectionAgent',
      resourceId: principal.agentId,
      summary: `${principal.fullName} updated profile / payout details`,
    });

    sendSuccess(req, res, { user: updatedUser, agent: updatedAgent, onboardingApp });
  } catch (err) {
    next(err);
  }
});
