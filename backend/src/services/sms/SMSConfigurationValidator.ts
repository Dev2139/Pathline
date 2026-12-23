import { env } from '../../config/env.js';
import type { SmsOperatingMode } from './types.js';

export interface SmsConfigValidationSummary {
  provider: string;
  operatingMode: SmsOperatingMode;
  smsEnabled: boolean;
  smsTestMode: boolean;
  nodeEnv: string;
  senderId: string;
  senderIdApprovedConfigured: boolean;
  hasUsername: boolean;
  usernameMasked: string;
  hasPassword: boolean;
  dltPeIdConfigured: boolean;
  dltTmId: string;
  dltChainId: string;
  smsApiHttpsConfigured: boolean;
  balanceApiConfigured: boolean;
  dlrApiConfigured: boolean;
  senderIdsApiConfigured: boolean;
  allowedTestPhonesCount: number;
  liveSendingReady: boolean;
  blockingIssues: string[];
  warnings: string[];
}

export function normalizeIndianMobile10(input: string): string | null {
  const digits = String(input ?? '').replace(/\D/g, '');
  if (digits.length === 10 && /^[6-9]\d{9}$/.test(digits)) {
    return digits;
  }
  if (digits.length === 12 && digits.startsWith('91') && /^[6-9]\d{9}$/.test(digits.slice(2))) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0') && /^[6-9]\d{9}$/.test(digits.slice(1))) {
    return digits.slice(1);
  }
  return null;
}

export function maskIndianMobile(input: string): string {
  const p10 = normalizeIndianMobile10(input);
  if (p10) {
    return `+91-${p10.slice(0, 2)}****${p10.slice(-4)}`;
  }
  const clean = String(input ?? '').replace(/\s+/g, '');
  if (clean.length <= 4) return '****';
  return `${clean.slice(0, 2)}****${clean.slice(-2)}`;
}

export function getAllowedTestPhones(): string[] {
  const combined = `${env.SMS_TEST_ALLOWED_PHONES},${env.OTP_TEST_ALLOWED_PHONES}`;
  return Array.from(
    new Set(
      combined
        .split(',')
        .map((p) => normalizeIndianMobile10(p))
        .filter((p): p is string => Boolean(p)),
    ),
  );
}

export function resolveSmsOperatingMode(): SmsOperatingMode {
  if (!env.SMS_ENABLED) {
    return 'DEVELOPMENT_MOCK';
  }
  if (env.SMS_TEST_MODE) {
    return 'STAGING_RESTRICTED';
  }
  return 'PRODUCTION_LIVE';
}

export function isHttpsUrl(value: string | undefined): boolean {
  if (!value) return false;
  try {
    const u = new URL(value.trim());
    return u.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isSafeProviderEndpoint(value: string | undefined, requireHttps: boolean): boolean {
  if (!value?.trim()) return false;
  try {
    const u = new URL(value.trim());
    if (requireHttps) return u.protocol === 'https:';
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export class SMSConfigurationValidator {
  static inspect(): SmsConfigValidationSummary {
    const operatingMode = resolveSmsOperatingMode();
    const blockingIssues: string[] = [];
    const warnings: string[] = [];

    const hasUsername = Boolean(env.BHASH_USERNAME?.trim());
    const hasPassword = Boolean(env.BHASH_PASSWORD?.trim());
    const senderId = env.BHASH_SENDER_ID?.trim() || 'PATHLI';
    const dltPeIdConfigured = Boolean(env.DLT_PE_ID?.trim());
    const requireHttps = operatingMode === 'PRODUCTION_LIVE' || env.NODE_ENV === 'production';
    const smsApiHttpsConfigured = isHttpsUrl(env.BHASH_SMS_API_URL);
    const balanceApiConfigured = isSafeProviderEndpoint(env.BHASH_BALANCE_API_URL, requireHttps);
    const dlrApiConfigured = isSafeProviderEndpoint(env.BHASH_DELIVERY_REPORT_API_URL, requireHttps);
    const senderIdsApiConfigured = isSafeProviderEndpoint(env.BHASH_SENDER_IDS_API_URL, requireHttps);
    const allowedTestPhones = getAllowedTestPhones();

    if (!env.SMS_ENABLED) {
      warnings.push(
        'SMS_ENABLED is false: running in isolated test/mock mode; no external BHASH SMS messages are transmitted.',
      );
    }

    if (senderId !== 'PATHLI') {
      blockingIssues.push(`BHASH_SENDER_ID must be PATHLI (received "${senderId}").`);
    }

    if (!hasUsername || !hasPassword) {
      blockingIssues.push('BHASH_USERNAME or BHASH_PASSWORD is missing.');
    }

    if (!dltPeIdConfigured) {
      blockingIssues.push('DLT_PE_ID is missing (Principal Entity ID required for live DLT submission).');
    }

    if (!env.BHASH_SMS_API_URL?.trim()) {
      blockingIssues.push('BHASH_SMS_API_URL is not configured.');
    } else if (!smsApiHttpsConfigured) {
      const msg = 'BHASH_SMS_API_URL must use a verified https:// endpoint before live production SMS.';
      if (requireHttps) {
        blockingIssues.push(msg);
      } else {
        warnings.push(msg);
      }
    }

    if (!env.BHASH_PRIORITY) {
      blockingIssues.push('BHASH_PRIORITY (e.g. ndnd) is not confirmed.');
    }

    if (operatingMode === 'STAGING_RESTRICTED' && allowedTestPhones.length === 0) {
      blockingIssues.push('Staging mode (SMS_ENABLED=true, SMS_TEST_MODE=true) requires SMS_TEST_ALLOWED_PHONES.');
    }

    const templateEnvIds: Array<[string, string]> = [
      ['PHLEBO_ASSIGNMENT', env.DLT_TEMPLATE_PHLEBO_ASSIGNMENT],
      ['BOOKING_CONFIRMATION', env.DLT_TEMPLATE_BOOKING_CONFIRMATION],
      ['REPORT_REMINDER', env.DLT_TEMPLATE_REPORT_REMINDER],
      ['SAMPLE_PICK_OTP', env.DLT_TEMPLATE_SAMPLE_PICK_OTP],
      ['REPORT_DELIVERY', env.DLT_TEMPLATE_REPORT_DELIVERY],
      ['BOOKING_CANCELLATION', env.DLT_TEMPLATE_BOOKING_CANCELLATION],
      ['COLLECTION_RESCHEDULED', env.DLT_TEMPLATE_COLLECTION_RESCHEDULED],
      ['SAMPLE_DROP_OTP', env.DLT_TEMPLATE_SAMPLE_DROP_OTP],
    ];
    const missingTemplateIds = templateEnvIds.filter(([, id]) => !id.trim()).map(([k]) => k);
    if (missingTemplateIds.length > 0) {
      warnings.push(
        `DLT template IDs missing for: ${missingTemplateIds.join(', ')}. Live BHASH sending is blocked for unmapped templates.`,
      );
    }

    const u = env.BHASH_USERNAME?.trim() ?? '';
    const usernameMasked = u.length > 4 ? `${u.slice(0, 3)}***${u.slice(-2)}` : u ? '***' : 'UNSET';

    return {
      provider: env.SMS_PROVIDER,
      operatingMode,
      smsEnabled: env.SMS_ENABLED,
      smsTestMode: env.SMS_TEST_MODE,
      nodeEnv: env.NODE_ENV,
      senderId,
      senderIdApprovedConfigured: senderId === 'PATHLI',
      hasUsername,
      usernameMasked,
      hasPassword,
      dltPeIdConfigured,
      dltTmId: env.DLT_TM_ID,
      dltChainId: env.DLT_CHAIN_ID,
      smsApiHttpsConfigured,
      balanceApiConfigured,
      dlrApiConfigured,
      senderIdsApiConfigured,
      allowedTestPhonesCount: allowedTestPhones.length,
      liveSendingReady: env.SMS_ENABLED && !env.SMS_TEST_MODE && blockingIssues.length === 0,
      blockingIssues,
      warnings,
    };
  }

  static assertCanSendLive(recipientPhone10: string): { allowed: boolean; reason?: string } {
    const mode = resolveSmsOperatingMode();
    if (mode === 'DEVELOPMENT_MOCK') {
      return { allowed: false, reason: 'SMS_ENABLED=false (mock adapter active).' };
    }
    const summary = this.inspect();
    if (mode === 'STAGING_RESTRICTED') {
      const allowedPhones = getAllowedTestPhones();
      if (!allowedPhones.includes(recipientPhone10)) {
        return {
          allowed: false,
          reason: 'Recipient mobile number is not in SMS_TEST_ALLOWED_PHONES for staging mode.',
        };
      }
      if (!summary.hasUsername || !summary.hasPassword || !env.BHASH_SMS_API_URL) {
        return {
          allowed: false,
          reason: summary.blockingIssues[0] ?? 'BHASH credentials or SMS URL missing.',
        };
      }
      return { allowed: true };
    }
    if (!summary.liveSendingReady) {
      return {
        allowed: false,
        reason: summary.blockingIssues.join(' ') || 'Live BHASH gateway configuration incomplete.',
      };
    }
    return { allowed: true };
  }
}
