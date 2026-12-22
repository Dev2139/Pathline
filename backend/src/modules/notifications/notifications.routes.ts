import { Router, type Router as RouterType } from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { env } from '../../config/env.js';
import { extractBearerOrCookieToken } from '../../middleware/auth.js';
import { AppError } from '../../middleware/errorHandler.js';
import { NotificationModel } from '../../models/Identity.js';
import { sendSuccess } from '../../utils/response.js';

export const notificationsRouter: RouterType = Router();

function buildRecipientScopeFilter(userId: string, portalScope: string) {
  const broadcastClause = { recipientUserId: null, recipientPortalScope: portalScope };
  if (mongoose.Types.ObjectId.isValid(userId)) {
    return {
      $or: [{ recipientUserId: new mongoose.Types.ObjectId(userId) }, broadcastClause],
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

  const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as {
    userId?: string;
    sub?: string;
    portalScope?: string;
  };
  const userId = decoded.userId ?? decoded.sub;
  if (!userId || !decoded.portalScope) {
    throw new AppError('Invalid session token', 401, 'INVALID_TOKEN');
  }
  return { userId, portalScope: decoded.portalScope };
}

notificationsRouter.get('/', async (req, res, next) => {
  try {
    const { userId, portalScope } = decodeAnyPrincipal(req);
    const items = await NotificationModel.find(buildRecipientScopeFilter(userId, portalScope))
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
    const { userId, portalScope } = decodeAnyPrincipal(req);
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new AppError('Notification not found', 404, 'NOT_FOUND');
    }
    const updated = await NotificationModel.findOneAndUpdate(
      {
        _id: req.params.id,
        ...buildRecipientScopeFilter(userId, portalScope),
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
    const { userId, portalScope } = decodeAnyPrincipal(req);
    await NotificationModel.updateMany(
      {
        isRead: false,
        ...buildRecipientScopeFilter(userId, portalScope),
      },
      { $set: { isRead: true, readAt: new Date() } },
    );
    sendSuccess(req, res, { markedAllRead: true });
  } catch (err) {
    next(err);
  }
});
