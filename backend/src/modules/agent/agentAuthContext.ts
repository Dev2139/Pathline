import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { AppError } from '../../middleware/errorHandler.js';
import { extractBearerOrCookieToken } from '../../middleware/auth.js';
import { UserModel } from '../../models/User.js';
import { CollectionAgentModel, type ICollectionAgent } from '../../models/Partner.js';

export function authenticateAgentMiddleware(req: Request, _res: Response, next: NextFunction): void {
  const token = extractBearerOrCookieToken(req);
  if (!token) {
    next(new AppError('Agent authentication required', 401, 'UNAUTHORIZED'));
    return;
  }
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, {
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
  if (
    !agent?.kycVerified ||
    agent.approvalStatus !== 'APPROVED' ||
    agent.availability !== 'ONLINE' ||
    agent.agentType !== 'PHLEBOTOMIST' ||
    !agent.qualification?.trim()
  ) {
    return { _id: null };
  }

  return {
    status: 'AGENT_ASSIGNMENT_PENDING',
    acceptanceStatus: 'ACCEPTED',
    assignedAgentId: null,
    declinedAgentIds: { $ne: agentId },
    collectionMethod: { $ne: 'LAB_VISIT' },
    ...(agent.authorizedLaboratoryIds?.length
      ? { laboratoryId: { $in: agent.authorizedLaboratoryIds } }
      : {}),
    ...(agent.pincodes?.length ? { pincode: { $in: agent.pincodes } } : { city: agent.city }),
    appointmentDate: { $gte: getTodayIstDate() },
    $or: [{ acceptanceDeadline: { $gt: new Date() } }, { acceptanceDeadline: null }],
  };
}
