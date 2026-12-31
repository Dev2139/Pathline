import { Router, type Router as RouterType } from 'express';
import mongoose from 'mongoose';
import { env } from '../../config/env.js';
import { extractBearerOrCookieToken } from '../../middleware/auth.js';
import { AppError } from '../../middleware/errorHandler.js';
import { NotificationModel } from '../../models/Identity.js';
import { sendSuccess } from '../../utils/response.js';
import { getAuthenticatedCustomer } from '../../middleware/customerAuth.js';
import type { Request } from 'express';
import { verifySessionToken } from '../../middleware/sessionToken.js';

export const notificationsRouter: RouterType = Router();

function buildRecipientScopeFilter(userId: string, portalScope: string) {
  const scope = portalScope as 'customer' | 'admin' | 'super-admin' | 'laboratory' | 'agent';
  const broadcastClause = { recipientUserId: null, recipientPortalScope: scope };
  if (mongoose.Types.ObjectId.isValid(userId)) {
    return {
      $or: [{ recipientUserId: new mongoose.Types.ObjectId(userId), recipientPortalScope: scope }, broadcastClause],
    };
  }
  return broadcastClause;
}

function decodeAnyPrincipal(req: Parameters<RouterType['get']>[1] extends (a: infer R, ...rest: never[]) => unknown ? R : never) {
  const token =
    extractBearerOrCookieToken(req) ??
    (req.cookies?.pathline_customer_session as string | undefined) ??
    null;
  if (!token) throw new AppError('Authentication required', 401, 'UNAUTHORIZED');

  const decoded = verifySessionToken(token) as {
    userId?: string;
    sub?: string;
    stage?:string;
    portalScope?: string;
  };
  const userId = decoded.userId ?? decoded.sub;
  if (!userId || !decoded.portalScope || decoded.stage) {
    throw new AppError('Invalid session token', 401, 'INVALID_TOKEN');
  }
  return { userId, portalScope: decoded.portalScope };
}

async function notificationScope(req:Request){
  const {userId,portalScope}=decodeAnyPrincipal(req);
  if(portalScope!=='customer')return buildRecipientScopeFilter(userId,portalScope);
  const customer=await getAuthenticatedCustomer(req);
  // Legacy bookings reference a CustomerAccount, unified sessions reference a User.
  // Never show a missing-recipient clinical notification as a broadcast.
  return {recipientPortalScope:'customer' as const,recipientUserId:{$in:customer.userId?[customer._id,customer.userId]:[customer._id]}};
}

notificationsRouter.get('/', async (req, res, next) => {
  try {
    res.setHeader('Cache-Control','private, no-store');
    const items = await NotificationModel.find(await notificationScope(req))
      .sort({ createdAt: -1 })
      .limit(40)
      .lean();

    const unreadCount = items.filter((n) => !n.isRead).length;
    sendSuccess(req, res, { items, unreadCount });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.patch('/:id/read', async (req, res, next) => {
  try {
    const scope=await notificationScope(req);
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new AppError('Notification not found', 404, 'NOT_FOUND');
    }
    const updated = await NotificationModel.findOneAndUpdate(
      {
        _id: req.params.id,
        ...scope,
      },
      { $set: { isRead: true, readAt: new Date() } },
      { new: true },
    ).lean();
    if (!updated) throw new AppError('Notification not found', 404, 'NOT_FOUND');
    sendSuccess(req, res, updated);
  } catch (err) {
    next(err);
  }
});

notificationsRouter.patch('/read-all', async (req, res, next) => {
  try {
    const scope=await notificationScope(req);
    await NotificationModel.updateMany(
      {
        isRead: false,
        ...scope,
      },
      { $set: { isRead: true, readAt: new Date() } },
    );
    sendSuccess(req, res, { markedAllRead: true });
  } catch (err) {
    next(err);
  }
});
