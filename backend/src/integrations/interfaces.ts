export interface PaymentOrderRequest {
  receipt: string;
  amountPaise: number;
  currency: 'INR';
  notes?: Record<string, string>;
}

export interface PaymentOrderResult {
  gatewayOrderId: string;
  amountPaise: number;
  currency: 'INR';
}

export interface PaymentProvider {
  readonly providerName: string;
  createOrder(input: PaymentOrderRequest): Promise<PaymentOrderResult>;
  verifyPaymentSignature(orderId: string, paymentId: string, signature: string): boolean;
  verifyWebhookSignature(rawBody: string, signature: string): boolean;
}

export interface SmsProvider {
  readonly providerName: string;
  sendOtp(phone: string, otp: string): Promise<void>;
}

export interface EmailProvider {
  readonly providerName: string;
  sendEmail(to: string, subject: string, html: string): Promise<void>;
}

export interface StorageProvider {
  readonly providerName: string;
  putPrivateObject(key: string, data: Buffer, contentType: string): Promise<{ sha256: string }>;
  getSignedReadUrl(key: string, expiresInSeconds: number): Promise<string>;
}
