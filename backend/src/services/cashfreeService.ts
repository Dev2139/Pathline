import crypto from 'node:crypto';

export type CashfreeEnv = 'sandbox' | 'production';

export function getCashfreeConfig() {
  const rawEnv = (process.env.CASHFREE_ENV || 'sandbox').trim().toLowerCase();
  const mode: CashfreeEnv = rawEnv === 'production' ? 'production' : 'sandbox';
  const rawEnabled = (process.env.CASHFREE_ENABLED ?? 'true').trim().toLowerCase();
  const enabled = rawEnabled !== 'false' && rawEnabled !== '0' && rawEnabled !== 'no';
  const appId = process.env.CASHFREE_APP_ID?.trim() || '';
  const secretKey = process.env.CASHFREE_SECRET_KEY?.trim() || '';
  const apiVersion = process.env.CASHFREE_API_VERSION?.trim() || '2023-08-01';
  const baseUrl =
    mode === 'production'
      ? 'https://api.cashfree.com/pg'
      : 'https://sandbox.cashfree.com/pg';
  const configured = Boolean(appId && secretKey);
  const available = enabled && configured;

  return { mode, enabled, appId, secretKey, apiVersion, baseUrl, configured, available };
}

export function isCashfreeConfigured(): boolean {
  return getCashfreeConfig().available;
}

export interface CreateCashfreeOrderInput {
  orderId: string;
  orderAmountRupees: number;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  returnUrl: string;
  notifyUrl?: string;
}

export interface CashfreeOrderResponse {
  cf_order_id?: string;
  order_id: string;
  order_status: string;
  payment_session_id: string;
  order_amount: number;
  order_currency: string;
}

export async function createCashfreeOrder(
  input: CreateCashfreeOrderInput,
): Promise<CashfreeOrderResponse> {
  const cfg = getCashfreeConfig();
  if (!cfg.configured) {
    throw new Error('CASHFREE_NOT_CONFIGURED');
  }

  const sanitizedPhone = input.customerPhone.replace(/\D/g, '').slice(-10);
  if (!/^[6-9]\d{9}$/.test(sanitizedPhone)) {
    throw new Error('A valid 10-digit Indian mobile number is required for Cashfree payment.');
  }

  const payload: Record<string, unknown> = {
    order_id: input.orderId,
    order_amount: Number(input.orderAmountRupees.toFixed(2)),
    order_currency: 'INR',
    customer_details: {
      customer_id: input.customerId,
      customer_name: input.customerName.slice(0, 80),
      customer_phone: sanitizedPhone,
      ...(input.customerEmail ? { customer_email: input.customerEmail } : {}),
    },
    order_meta: {
      return_url: input.returnUrl,
      ...(input.notifyUrl ? { notify_url: input.notifyUrl } : {}),
    },
  };

  const resp = await fetch(`${cfg.baseUrl}/orders`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-version': cfg.apiVersion,
      'x-client-id': cfg.appId,
      'x-client-secret': cfg.secretKey,
    },
    body: JSON.stringify(payload),
  });

  const data = (await resp.json().catch(() => ({}))) as Partial<CashfreeOrderResponse> & {
    message?: string;
  };
  if (!resp.ok || !data.payment_session_id) {
    throw new Error(data.message || `Cashfree order creation failed (HTTP ${resp.status}).`);
  }

  return data as CashfreeOrderResponse;
}

export async function fetchCashfreeOrderStatus(orderId: string): Promise<{
  order_id: string;
  order_status: string;
  order_amount: number;
  order_currency: string;
  cf_order_id?: string;
  customer_details?: { customer_id?: string };
}> {
  const cfg = getCashfreeConfig();
  if (!cfg.configured) {
    throw new Error('CASHFREE_NOT_CONFIGURED');
  }

  const resp = await fetch(`${cfg.baseUrl}/orders/${encodeURIComponent(orderId)}`, {
    method: 'GET',
    headers: {
      'x-api-version': cfg.apiVersion,
      'x-client-id': cfg.appId,
      'x-client-secret': cfg.secretKey,
    },
  });

  const data = (await resp.json().catch(() => ({}))) as {
    order_id?: string;
    order_status?: string;
    order_amount?: number;
    order_currency?: string;
    cf_order_id?: string;
    customer_details?: { customer_id?: string };
    message?: string;
  };
  if (!resp.ok || !data.order_id) {
    throw new Error(data.message || `Unable to verify Cashfree order status (HTTP ${resp.status}).`);
  }

  return {
    order_id: data.order_id,
    order_status: String(data.order_status || 'ACTIVE'),
    order_amount: Number(data.order_amount || 0),
    order_currency: String(data.order_currency || 'INR'),
    cf_order_id: data.cf_order_id,
    customer_details: data.customer_details,
  };
}

export function verifyCashfreeWebhookSignature(params: {
  rawBody: string;
  timestamp: string;
  signature: string;
}): boolean {
  const cfg = getCashfreeConfig();
  if (!cfg.secretKey || !params.timestamp || !params.signature) return false;
  const computed = crypto
    .createHmac('sha256', cfg.secretKey)
    .update(`${params.timestamp}${params.rawBody}`)
    .digest('base64');
  const a = Buffer.from(computed);
  const b = Buffer.from(params.signature);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
