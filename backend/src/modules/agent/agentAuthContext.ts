import type { Request } from 'express';
import type { ICollectionAgent } from '../../models/Partner.js';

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
