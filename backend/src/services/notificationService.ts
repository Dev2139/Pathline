import mongoose from 'mongoose';
import type { PortalAudience } from '@pathline/shared-types';
import { NotificationModel } from '../models/Identity.js';
import { emitSyncEvent } from '../sockets/realtime.js';
import { logger } from '../config/logger.js';

export interface CreateNotificationInput {
  recipientUserId?: string | mongoose.Types.ObjectId | null;
  recipientPortalScope: PortalAudience;
  type: string;
  title: string;
  message: string;
  entityType?: string;
  entityId?: string;
  channels?: string[];
}

export async function dispatchNotification(input: CreateNotificationInput): Promise<void> {
  // A missing customer account must never turn a private notice into a portal broadcast.
  if(input.recipientPortalScope==='customer' && !input.recipientUserId && ['Booking','MedicalReport'].includes(input.entityType??'')) return;
  try {
    const channels = input.channels ?? ['IN_APP'];
    const doc = await NotificationModel.create({
      recipientUserId: input.recipientUserId ?? undefined,
      recipientPortalScope: input.recipientPortalScope,
      type: input.type,
      title: input.title,
      message: input.message,
      entityType: input.entityType,
      entityId: input.entityId,
      isRead: false,
      deliveryChannels: channels,
      deliveryStatus: channels.includes('EMAIL') || channels.includes('SMS') ? 'LOGGED_LOCAL' : 'SENT',
    });

    emitSyncEvent(
      'notification:new',
      {
        notificationId: String(doc._id),
        type: doc.type,
        title: doc.title,
        entityType: doc.entityType,
        entityId: doc.entityId,
      },
      {
        portalScope: input.recipientPortalScope,
        userId: input.recipientUserId ? String(input.recipientUserId) : undefined,
      },
    );
  } catch (err) {
    logger.warn({ err, type: input.type }, 'Failed to dispatch notification');
  }
}
