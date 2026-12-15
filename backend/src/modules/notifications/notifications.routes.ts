import { Router, type Router as RouterType } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { extractBearerOrCookieToken } from '../../middleware/auth.js';
import { AppError } from '../../middleware/errorHandler.js';
import { NotificationModel } from '../../models/Identity.js';
import { sendSuccess } from '../../utils/response.js';

export const notificationsRouter: RouterType = Router();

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
    const items = await NotificationModel.find({
      $or: [
        { recipientUserId: userId },
        { recipientUserId: null, recipientPortalScope: portalScope },
      ],
    })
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
    const updated = await NotificationModel.findOneAndUpdate(
      {
        _id: req.params.id,
        $or: [
          { recipientUserId: userId },
          { recipientUserId: null, recipientPortalScope: portalScope },
        ],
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
        $or: [
          { recipientUserId: userId },
          { recipientUserId: null, recipientPortalScope: portalScope },
        ],
      },
      { $set: { isRead: true, readAt: new Date() } },
    );
    sendSuccess(req, res, { markedAllRead: true });
  } catch (err) {
    next(err);
  }
});
