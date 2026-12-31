import type { NextFunction, Request, Response } from 'express';
import { env } from '../../config/env.js';
import { AppError } from '../../middleware/errorHandler.js';
import { extractBearerOrCookieToken } from '../../middleware/auth.js';
import { UserModel } from '../../models/User.js';
import { CollectionAgentModel, type ICollectionAgent } from '../../models/Partner.js';
import { verifySessionToken } from '../../middleware/sessionToken.js';

export function authenticateAgentMiddleware(req: Request, _res: Response, next: NextFunction): void {
  const token = extractBearerOrCookieToken(req);
  if (!token) {
    next(new AppError('Agent authentication required', 401, 'UNAUTHORIZED'));
    return;
  }
  try {
    const decoded = verifySessionToken(token, {
      audience: 'agent',
    }) as AgentTokenPayload;
    if (![decoded.userId, decoded.agentId].every(id => typeof id === 'string' && /^[a-f\d]{24}$/i.test(id))) {
      next(new AppError('Invalid agent session', 401, 'INVALID_TOKEN'));
      return;
    }
    void (async () => {
      const [user, agent] = await Promise.all([
        UserModel.findById(decoded.userId).select('status tokenVersion').lean(),
        CollectionAgentModel.findById(decoded.agentId).select('approvalStatus').lean(),
      ]);
      if (user && typeof decoded.tokenVersion === 'number' &&
          typeof user.tokenVersion === 'number' &&
          decoded.tokenVersion !== user.tokenVersion) {
        next(new AppError('Session has been revoked.', 401, 'SESSION_REVOKED'));
        return;
      }
      if (
        !user ||
        user.status !== 'ACTIVE' ||
        !agent ||
        agent.approvalStatus !== 'APPROVED'
      ) {
        next(
          new AppError(
            'Technician Portal access requires an approved active account.',
            403,
            'ACCOUNT_NOT_APPROVED',
          ),
        );
        return;
      }
      (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal = decoded;
      next();
    })().catch(next);
  } catch {
    next(new AppError('Invalid or expired agent session', 401, 'INVALID_TOKEN'));
  }
}

export interface AgentTokenPayload {
  userId: string;
  email: string;
  fullName: string;
  portalScope: 'agent';
  agentId: string;
  city: string;
  tokenVersion?: number;
}

export const COMPLETED_COLLECTION_STATUSES = new Set([
  'SAMPLE_COLLECTED',
  'SAMPLE_IN_TRANSIT',
  'SAMPLE_RECEIVED',
  'SAMPLE_ACCEPTED',
  'PROCESSING',
  'REPORT_UNDER_REVIEW',
  'REPORT_APPROVED',
  'REPORT_PUBLISHED',
  'COMPLETED',
]);

export const DELIVERED_TO_LAB_STATUSES = new Set([
  'SAMPLE_RECEIVED',
  'SAMPLE_ACCEPTED',
  'PROCESSING',
  'REPORT_UNDER_REVIEW',
  'REPORT_APPROVED',
  'REPORT_PUBLISHED',
  'COMPLETED',
]);

export const ACTIVE_QUEUE_STATUSES = new Set([
  'AGENT_ASSIGNMENT_PENDING',
  'AGENT_ASSIGNED',
  'AGENT_EN_ROUTE',
  'AGENT_ARRIVED',
  'PATIENT_VERIFIED',
  'SAMPLE_COLLECTED',
  'SAMPLE_IN_TRANSIT',
]);

export function getAgentPrincipal(req: Request): AgentTokenPayload {
  return (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
}

export function getTodayIstDate(): string {
  return new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
}

export function normalizePinList(pincodes?: Array<string | number> | null): string[] {
  if (!Array.isArray(pincodes)) return [];
  return Array.from(
    new Set(
      pincodes
        .map((p) => String(p ?? '').replace(/\D/g, '').slice(0, 6))
        .filter((p) => /^[1-9]\d{5}$/.test(p)),
    ),
  );
}

export function evaluateAgentEligibility(
  agent: Pick<
    ICollectionAgent,
    | 'approvalStatus'
    | 'kycVerified'
    | 'availability'
    | 'agentType'
    | 'qualification'
    | 'pincodes'
  > | null,
): {
  isEligible: boolean;
  reasons: string[];
  primaryReason: string | null;
  approvedPincodes: string[];
} {
  const reasons: string[] = [];
  const approvedPincodes = normalizePinList(agent?.pincodes);
  if (!agent) {
    return {
      isEligible: false,
      reasons: ['Collection agent profile not found.'],
      primaryReason: 'Collection agent profile not found.',
      approvedPincodes: [],
    };
  }
  const approval = String(agent.approvalStatus ?? '').trim().toUpperCase();
  if (approval !== 'APPROVED') {
    reasons.push(
      approval === 'SUSPENDED'
        ? 'Account is suspended by administrator.'
        : 'Account approval is pending with your state admin.',
    );
  }
  if (!agent.kycVerified) {
    reasons.push('KYC verification is pending approval.');
  }
  if (approvedPincodes.length === 0) {
    reasons.push('No approved coverage PIN codes assigned yet.');
  }
  if (String(agent.agentType ?? 'PHLEBOTOMIST').trim().toUpperCase() !== 'PHLEBOTOMIST') {
    reasons.push('Only phlebotomist accounts can receive home collection dispatches.');
  }
  if (String(agent.availability ?? '').trim().toUpperCase() !== 'ONLINE') {
    reasons.push('Switch your availability to ONLINE to receive live pickup requests.');
  }
  return {
    isEligible: reasons.length === 0,
    reasons,
    primaryReason: reasons[0] ?? null,
    approvedPincodes,
  };
}

export function pendingOfferScope(
  agent: Pick<
    ICollectionAgent,
    | 'approvalStatus'
    | 'kycVerified'
    | 'availability'
    | 'agentType'
    | 'qualification'
    | 'authorizedLaboratoryIds'
    | 'pincodes'
    | 'city'
  > | null,
  agentId: string,
) {
  const eligibility = evaluateAgentEligibility(agent);
  if (!eligibility.isEligible || !agent) {
    return { _id: null };
  }

  const normalizedPins = eligibility.approvedPincodes;
  return {
    $and: [
      {
        $or: [
          { status: 'AGENT_ASSIGNMENT_PENDING' as const, acceptanceStatus: 'ACCEPTED' as const },
          { status: 'CONFIRMED' as const, acceptanceStatus: { $in: ['PENDING', 'ACCEPTED', null] as const } },
          { status: 'AGENT_ASSIGNMENT_PENDING' as const, acceptanceStatus: { $in: ['PENDING', null] as const } },
        ],
      },
      {
        $or: [{ acceptanceDeadline: { $gt: new Date() } }, { acceptanceDeadline: null }],
      },
    ],
    assignedAgentId: null,
    declinedAgentIds: { $ne: agentId },
    collectionMethod: { $ne: 'LAB_VISIT' as const },
    pincode: { $in: normalizedPins },
    appointmentDate: { $gte: getTodayIstDate() },
  };
}
