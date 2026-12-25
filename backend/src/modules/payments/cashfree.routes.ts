import { Router, type Router as RouterType } from 'express';
import { z } from 'zod';
import {
  createCashfreeOrder,
  fetchCashfreeOrderStatus,
  getCashfreeConfig,
  verifyCashfreeWebhookSignature,
} from '../../services/cashfreeService.js';
import { getAuthenticatedCustomer } from '../../middleware/customerAuth.js';
import { recordAuditLog } from '../../middleware/auth.js';
import { AppError } from '../../middleware/errorHandler.js';
import { sendSuccess } from '../../utils/response.js';

export const cashfreeRouter: RouterType = Router();

// Public safe status endpoint (never exposes secrets)
cashfreeRouter.get('/config', (_req, res) => {
  const cfg = getCashfreeConfig();
  res.json({
    success: true,
    data: {
      configured: cfg.configured,
      enabled: cfg.enabled,
      available: cfg.available,
      env: cfg.mode,
      apiVersion: cfg.apiVersion,
    },
  });
});

// Create a Cashfree Sandbox/Production Payment Order (authenticated customer)
cashfreeRouter.post('/create-order', async (req, res, next) => {
  try {
    const customer = await getAuthenticatedCustomer(req);
    const cfg = getCashfreeConfig();
    if (!cfg.available) {
      throw new AppError(
        !cfg.enabled
          ? 'Cashfree online payments are currently disabled. Choose Pay at Sample Collection.'
          : 'Cashfree Payment Gateway credentials are not configured yet. Set CASHFREE_APP_ID and CASHFREE_SECRET_KEY in backend environment variables (Sandbox mode recommended), or use Pay at Sample Collection.',
        503,
        'CASHFREE_NOT_CONFIGURED',
      );
    }

    const body = z
      .object({
        orderRef: z.string().min(4).max(48).optional(),
        amountPaise: z.number().int().min(100),
        customerPhone: z.string().min(10).max(16).optional(),
        customerEmail: z.string().email().optional(),
        customerName: z.string().min(1).max(80).optional(),
      })
      .parse(req.body);

    const orderId = body.orderRef || `PLCF-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const frontendBase = process.env.FRONTEND_URL?.trim() || 'https://pathline.in';
    const backendBase = process.env.BACKEND_URL?.trim() || frontendBase;
    const returnUrl =
      process.env.CASHFREE_RETURN_URL?.trim() ||
      `${frontendBase}/checkout?cf_order_id={order_id}`;
    const notifyUrl =
      process.env.CASHFREE_NOTIFY_URL?.trim() ||
      `${backendBase}/api/v1/payments/cashfree/webhook`;

    const order = await createCashfreeOrder({
      orderId,
      orderAmountRupees: body.amountPaise / 100,
      customerId: String(customer._id),
      customerName: body.customerName || customer.fullName || 'Pathline Customer',
      customerPhone: body.customerPhone || customer.phone || '9999999999',
      customerEmail: body.customerEmail || customer.email || undefined,
      returnUrl,
      notifyUrl,
    });

    await recordAuditLog(req, {
      action: 'CASHFREE_ORDER_CREATED',
      resourceType: 'PaymentOrder',
      resourceId: order.order_id,
      summary: `Created Cashfree ${cfg.mode} order ${order.order_id} for ₹${order.order_amount}`,
    });

    sendSuccess(
      req,
      res,
      {
        orderId: order.order_id,
        cfOrderId: order.cf_order_id,
        paymentSessionId: order.payment_session_id,
        amountRupees: order.order_amount,
        currency: order.order_currency,
        env: cfg.mode,
      },
      201,
    );
  } catch (err) {
    next(err);
  }
});

// Authoritative server-side order status verification
cashfreeRouter.get('/orders/:orderId/status', async (req, res, next) => {
  try {
    await getAuthenticatedCustomer(req);
    const orderId = String(req.params.orderId || '').trim();
    if (!orderId) {
      throw new AppError('Order ID is required.', 400, 'INVALID_ORDER_ID');
    }
    const status = await fetchCashfreeOrderStatus(orderId);
    const cfg = getCashfreeConfig();
    sendSuccess(req, res, {
      orderId: status.order_id,
      cfOrderId: status.cf_order_id,
      orderStatus: status.order_status,
      paid: status.order_status === 'PAID',
      amountRupees: status.order_amount,
      currency: status.order_currency,
      env: cfg.mode,
    });
  } catch (err) {
    next(err);
  }
});

// Official Cashfree Webhook endpoint (authenticated via HMAC-SHA256 signature)
cashfreeRouter.post('/webhook', async (req, res) => {
  try {
    const timestamp = String(req.header('x-webhook-timestamp') || '');
    const signature = String(req.header('x-webhook-signature') || '');
    const rawBody =
      (req as { rawBody?: string }).rawBody ??
      (typeof req.body === 'string'
        ? req.body
        : JSON.stringify(req.body ?? {}));

    if (!verifyCashfreeWebhookSignature({ rawBody, timestamp, signature })) {
      res.status(401).json({ success: false, message: 'Invalid Cashfree webhook signature.' });
      return;
    }

    const parsed = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body) as {
      type?: string;
      data?: { order?: { order_id?: string }; payment?: { payment_status?: string; cf_payment_id?: string } };
    };

    const orderId = parsed?.data?.order?.order_id;
    const paymentStatus = parsed?.data?.payment?.payment_status;
    await recordAuditLog(req, {
      action: 'CASHFREE_WEBHOOK_RECEIVED',
      resourceType: 'PaymentWebhook',
      resourceId: orderId || 'unknown',
      summary: `Cashfree webhook ${parsed?.type || 'EVENT'} (${paymentStatus || 'UNKNOWN'}) for order ${orderId || 'unknown'}`,
    });

    res.status(200).json({ success: true, received: true });
  } catch {
    res.status(400).json({ success: false, message: 'Unable to process Cashfree webhook.' });
  }
});
