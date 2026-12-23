import { PlatformSettingModel } from '../models/Governance.js';
import { CompensationRuleModel } from '../models/Earnings.js';

export interface SopDocumentPolicyItem {
  id: string;
  title: string;
  category: string;
  description: string;
  version: string;
  updatedAt: string;
  pdfUrl?: string;
  downloadAllowed: boolean;
  isPrimary?: boolean;
  highlights: string[];
}

export interface AgentPortalRuntimeConfig {
  dailyCollectionTarget: number;
  dispatchPoolTimerMinutes: number;
  minWithdrawalPaise: number;
  supportPhone: string;
  supportWhatsapp: string;
  supportAvailability: string;
  primarySopPdfUrl: string;
  baseFeePaise: number;
  sampleOnlyFeePaise: number;
  leadCommissionPaise: number;
  perKmPaise: number;
  tierPolicies: {
    goldTarget180d: number;
    goldReward: string;
    goldCountsSampleOnly: boolean;
    silverTarget90d: number;
    silverReward: string;
    leadTarget: number;
    leadReward: string;
  };
}

export const DEFAULT_SOP_MANUALS: SopDocumentPolicyItem[] = [
  {
    id: 'sop-collection-manual',
    title: 'Standard Sample Collection Manual',
    category: 'Clinical Phlebotomy',
    description:
      'Step-by-step protocol covering doorstep verification PIN, vacutainer tube order of draw, barcode sealing, and patient safety.',
    version: 'v2.6',
    updatedAt: 'Pathline Clinical QC v2.6',
    downloadAllowed: true,
    isPrimary: true,
    highlights: [
      'Always verify the 4-digit Customer Collection PIN inside the app before opening sterile supplies.',
      'Order of draw: Citrate (Light Blue) -> Clot/SST (Red/Yellow) -> Heparin -> EDTA (Lavender) -> Fluoride (Grey).',
      'Gently invert EDTA and Citrate tubes 8-10 times immediately; never shake vigorously.',
      'Attach unique barcoded label on the tube body prior to sealing in the 2°C-8°C secondary pouch.',
    ],
  },
  {
    id: 'sop-awards-policy',
    title: 'Awards, Rewards, Cashback & Benefit Policy',
    category: 'Rewards & Benefits',
    description:
      'Official eligibility criteria and administrator-approved milestone rules across Gold Champion, Silver Specialist, and Business Catalyst tiers.',
    version: 'v2.4',
    updatedAt: 'Pathline Partner Operations',
    downloadAllowed: true,
    highlights: [
      'Gold Champion Tier: Qualifying Business & Sample Collection deliveries within the configured window unlock tier rewards when approved by Admin Operations.',
      'Silver Specialist Tier: Qualifying doorstep sample collections within the configured window count toward Specialist recognition.',
      'Business Catalyst: Qualifying Lead-Only bookings handed over to partner laboratories generate lead-credit commissions.',
    ],
  },
  {
    id: 'sop-operational-guidelines',
    title: 'Field Operational Guidelines & Code of Conduct',
    category: 'Operations',
    description:
      'Punctuality SLAs, uniform & ID badge standards, doorstep payment receipt rules, and escalation procedures.',
    version: 'v2.1',
    updatedAt: 'Pathline Field Ops',
    downloadAllowed: true,
    highlights: [
      'Arrive within the booked 1-hour slot window and tap Mark Arrived at the patient doorstep.',
      'Confirm fasting status before venipuncture; record Collection Failed cleanly if mandatory fasting was violated.',
      'Record Cash or UPI transaction references immediately inside the app before leaving the doorstep.',
    ],
  },
  {
    id: 'sop-cold-chain',
    title: 'Cold Chain Protocols (2°C - 8°C)',
    category: 'Cold Chain',
    description:
      'Gel pack pre-conditioning, insulated carrier packing, and thermal protection during extreme summer and winter shifts.',
    version: 'v2.3',
    updatedAt: 'Pathline Clinical QC',
    downloadAllowed: true,
    highlights: [
      'Keep EDTA and serum gel tubes inside conditioned 2°C-8°C insulated carriers.',
      'Always separate tubes from frozen gel packs with a foam divider to prevent hemolysis.',
      'Never leave specimen carriers inside parked vehicles exposed to direct sunlight.',
    ],
  },
  {
    id: 'sop-transportation',
    title: 'Sample Transportation Guidelines',
    category: 'Logistics',
    description:
      'Upright rack placement, vibration minimization, biohazard double-bagging, and lab transit cutoffs.',
    version: 'v2.0',
    updatedAt: 'Pathline Logistics',
    downloadAllowed: true,
    highlights: [
      'Allow SST / Red-top tubes to stand upright for 20-30 minutes for clot retraction before vigorous movement.',
      'Seal each patient specimen in an individual leak-proof biohazard pouch with absorbent pad.',
      'Start Lab Transit in-app immediately after sample collection so receiving labs prepare QC intake.',
    ],
  },
  {
    id: 'sop-safety-infection',
    title: 'Safety & Infection Control Protocol',
    category: 'Biosafety',
    description:
      'Hand hygiene, single-use needle safety, sharps container handling, and biomedical waste disposal.',
    version: 'v2.2',
    updatedAt: 'Pathline Biosafety',
    downloadAllowed: true,
    highlights: [
      'Use fresh disposable gloves and sanitize hands before and after every patient visit.',
      'Never recap used needles; dispose immediately into puncture-proof sharps container.',
      'Return biohazard waste to authorized partner laboratory disposal bins at handover.',
    ],
  },
  {
    id: 'sop-lab-handover',
    title: 'Laboratory Handover & Chain-of-Custody Procedures',
    category: 'Lab Handover',
    description:
      'Barcode scanning, seal integrity verification, temperature confirmation, and receiver signature capture at partner laboratories.',
    version: 'v2.5',
    updatedAt: 'Pathline Clinical QC',
    downloadAllowed: true,
    highlights: [
      'Present all sealed tubes and confirm barcode match with the laboratory sample receptionist.',
      'Verify seal intactness, cold-chain condition, and capture receiver name, staff ID, and digital signature.',
      'Wallet credits move from Pending to Approved automatically once the lab confirms QC acceptance.',
    ],
  },
];

const SETTING_KEYS = [
  'agent_daily_collection_target',
  'agent_dispatch_pool_minutes',
  'agent_min_withdrawal_paise',
  'agent_support_phone',
  'support_phone',
  'agent_support_whatsapp',
  'support_whatsapp',
  'agent_support_availability',
  'agent_primary_sop_pdf_url',
  'agent_sop_documents',
] as const;

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

export async function getAgentPortalRuntimeConfig(): Promise<AgentPortalRuntimeConfig> {
  const [settings, rule] = await Promise.all([
    PlatformSettingModel.find({ key: { $in: [...SETTING_KEYS] } }).lean(),
    CompensationRuleModel.findOne({ isActive: true }).sort({ effectiveFrom: -1 }).lean(),
  ]);

  const map = new Map(settings.map((s) => [s.key, s.value]));

  const baseFeePaise = rule?.baseFeePaise ?? 15000;
  const sampleOnlyFeePaise = rule?.sampleOnlyFeePaise ?? baseFeePaise;
  const leadCommissionPaise = rule?.leadCommissionPaise ?? baseFeePaise;

  return {
    dailyCollectionTarget:
      rule?.dailyCollectionTarget ??
      parsePositiveInt(map.get('agent_daily_collection_target'), 10),
    dispatchPoolTimerMinutes:
      rule?.dispatchPoolTimerMinutes ??
      parsePositiveInt(map.get('agent_dispatch_pool_minutes'), 10),
    minWithdrawalPaise:
      rule?.minWithdrawalPaise ??
      parsePositiveInt(map.get('agent_min_withdrawal_paise'), 20000),
    supportPhone:
      map.get('agent_support_phone')?.trim() ||
      map.get('support_phone')?.trim() ||
      process.env.SUPPORT_PHONE?.trim() ||
      '+91-8755245919',
    supportWhatsapp:
      map.get('agent_support_whatsapp')?.trim() ||
      map.get('support_whatsapp')?.trim() ||
      process.env.SUPPORT_WHATSAPP?.trim() ||
      '918755245919',
    supportAvailability:
      map.get('agent_support_availability')?.trim() ||
      '24/7 Pathline Operations Control Room',
    primarySopPdfUrl: map.get('agent_primary_sop_pdf_url')?.trim() || '',
    baseFeePaise,
    sampleOnlyFeePaise,
    leadCommissionPaise,
    perKmPaise: rule?.perKmPaise ?? 1000,
    tierPolicies: {
      goldTarget180d: rule?.tierPolicies?.goldTarget180d ?? 100,
      goldReward:
        rule?.tierPolicies?.goldReward ??
        'Configured Gold Champion Term Cover, Recharge Voucher, Silver Coin & Priority Commission',
      goldCountsSampleOnly: Boolean(rule?.tierPolicies?.goldCountsSampleOnly),
      silverTarget90d: rule?.tierPolicies?.silverTarget90d ?? 125,
      silverReward:
        rule?.tierPolicies?.silverReward ??
        'Configured Silver Specialist Cover, Streak Recharge Voucher & Collection Payout',
      leadTarget: rule?.tierPolicies?.leadTarget ?? 10,
      leadReward:
        rule?.tierPolicies?.leadReward ??
        'Configured Business-Generation Commission credited upon lab completion',
    },
  };
}

export async function getConfiguredSopDocuments(): Promise<{
  primarySopPdfUrl: string;
  manuals: SopDocumentPolicyItem[];
}> {
  const settings = await PlatformSettingModel.find({
    key: { $in: ['agent_primary_sop_pdf_url', 'agent_sop_documents'] },
  }).lean();
  const map = new Map(settings.map((s) => [s.key, s.value]));
  const primarySopPdfUrl = map.get('agent_primary_sop_pdf_url')?.trim() || '';

  let customManuals: SopDocumentPolicyItem[] = [];
  const rawJson = map.get('agent_sop_documents')?.trim();
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson) as unknown;
      if (Array.isArray(parsed)) {
        customManuals = parsed.filter(
          (item): item is SopDocumentPolicyItem =>
            Boolean(item && typeof item === 'object' && 'id' in item && 'title' in item),
        );
      }
    } catch {
      customManuals = [];
    }
  }

  const mergedMap = new Map<string, SopDocumentPolicyItem>();
  for (const item of DEFAULT_SOP_MANUALS) {
    mergedMap.set(item.id, {
      ...item,
      pdfUrl: item.isPrimary && primarySopPdfUrl ? primarySopPdfUrl : item.pdfUrl,
    });
  }
  for (const item of customManuals) {
    mergedMap.set(item.id, {
      ...item,
      downloadAllowed: item.downloadAllowed !== false,
      highlights: Array.isArray(item.highlights) ? item.highlights : [],
      version: item.version || 'v1.0',
      updatedAt: item.updatedAt || 'Admin Published',
    });
  }

  return {
    primarySopPdfUrl,
    manuals: Array.from(mergedMap.values()),
  };
}

export interface MilestoneTierComputationInput {
  agentId: string;
  bookings: Array<{
    assignedAgentId?: unknown;
    createdByAgentId?: unknown;
    leadSource?: string;
    status: string;
    updatedAt?: Date;
    createdAt?: Date;
  }>;
  deliveredStatuses: Set<string>;
  runtimeConfig: AgentPortalRuntimeConfig;
}

export function computeAgentMilestoneTiers({
  agentId,
  bookings,
  deliveredStatuses,
  runtimeConfig,
}: MilestoneTierComputationInput) {
  const now = new Date();
  const days180Ago = new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000);
  const days90Ago = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
  const { tierPolicies, baseFeePaise, leadCommissionPaise } = runtimeConfig;

  const goldTarget = tierPolicies.goldTarget180d;
  const silverTarget = tierPolicies.silverTarget90d;
  const leadTarget = tierPolicies.leadTarget;

  const goldCount = bookings.filter((b) => {
    const refDate = b.updatedAt ?? b.createdAt ?? now;
    const isSelfCollect = b.leadSource === 'AGENT_SELF_COLLECT';
    const isSampleOnlyAllowed =
      tierPolicies.goldCountsSampleOnly && b.leadSource === 'AGENT_SAMPLE_ONLY';
    return (
      deliveredStatuses.has(b.status) &&
      String(b.assignedAgentId ?? '') === agentId &&
      (isSelfCollect || isSampleOnlyAllowed) &&
      refDate >= days180Ago
    );
  }).length;

  const silverCount = bookings.filter((b) => {
    const refDate = b.updatedAt ?? b.createdAt ?? now;
    return (
      deliveredStatuses.has(b.status) &&
      String(b.assignedAgentId ?? '') === agentId &&
      refDate >= days90Ago
    );
  }).length;

  const catalystCount = bookings.filter(
    (b) =>
      deliveredStatuses.has(b.status) &&
      String(b.createdByAgentId ?? '') === agentId &&
      b.leadSource === 'AGENT_LEAD_ONLY',
  ).length;

  const tiers = [
    {
      key: 'GOLD_CHAMPION' as const,
      badge: 'Gold Champion Tier',
      title: 'Business & Sample Collection',
      subtitle: tierPolicies.goldCountsSampleOnly
        ? 'Lead + Doorstep Collection Completed'
        : 'Lead Generation + Doorstep Collection by Same Agent',
      windowLabel: 'Target (180 Days)',
      current: goldCount,
      target: goldTarget,
      remaining: Math.max(0, goldTarget - goldCount),
      unitLabel: 'Orders',
      progressPercent: Math.min(100, Math.round((goldCount / Math.max(1, goldTarget)) * 100)),
      unlocked: goldCount >= goldTarget,
      eligibilitySummary: tierPolicies.goldCountsSampleOnly
        ? 'Requires lab-delivered orders assigned to you within 180 days.'
        : 'Requires lab-delivered Business & Sample Collection orders within 180 days (collection-only orders excluded).',
      perks: [
        tierPolicies.goldReward,
        `Active Collection Base Rate: ₹${Math.round(baseFeePaise / 100)} per qualifying order`,
      ],
      ctaHint:
        goldCount >= goldTarget
          ? 'Gold Champion milestone unlocked!'
          : `${Math.max(0, goldTarget - goldCount)} more orders to achieve Gold`,
    },
    {
      key: 'SILVER_SPECIALIST' as const,
      badge: 'Silver Specialist Tier',
      title: 'Sample Collection Specialist',
      subtitle: 'Doorstep Phlebotomy & Lab Delivery',
      windowLabel: 'Target (90 Days)',
      current: silverCount,
      target: silverTarget,
      remaining: Math.max(0, silverTarget - silverCount),
      unitLabel: 'Collections',
      progressPercent: Math.min(100, Math.round((silverCount / Math.max(1, silverTarget)) * 100)),
      unlocked: silverCount >= silverTarget,
      eligibilitySummary:
        'Counts qualifying doorstep sample collections delivered to partner laboratories within 90 days.',
      perks: [
        tierPolicies.silverReward,
        `Active Base Rate: ₹${Math.round(baseFeePaise / 100)} per doorstep collection`,
      ],
      ctaHint:
        silverCount >= silverTarget
          ? 'Silver Specialist milestone unlocked!'
          : `${Math.max(0, silverTarget - silverCount)} more collections to unlock`,
    },
    {
      key: 'BUSINESS_CATALYST' as const,
      badge: 'Business Catalyst',
      title: 'Business Generation (Leads)',
      subtitle: 'Patient Package Booking (Collected by Pool)',
      windowLabel: 'Target (Active Leads)',
      current: catalystCount,
      target: leadTarget,
      remaining: Math.max(0, leadTarget - catalystCount),
      unitLabel: 'Leads',
      progressPercent: Math.min(100, Math.round((catalystCount / Math.max(1, leadTarget)) * 100)),
      unlocked: catalystCount >= leadTarget,
      eligibilitySummary:
        'Counts Lead-Only bookings generated by you and delivered to a laboratory by pool collectors.',
      perks: [
        tierPolicies.leadReward,
        `Configured Lead Commission: ₹${Math.round(leadCommissionPaise / 100)} per qualified lead`,
        'No physical collection required for business-only bookings',
      ],
      ctaHint:
        catalystCount >= leadTarget
          ? 'Business Catalyst target achieved!'
          : `${catalystCount} qualified leads delivered so far`,
    },
  ];

  return {
    tiers,
    activeBannerTier: tiers[0]!,
  };
}
