import { APPROVED_BHASH_TEMPLATE_IDS } from './SMSTemplateRegistry.js';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import {
  SMSConfigurationValidator,
  isHttpsUrl,
  maskIndianMobile,
  normalizeIndianMobile10,
  resolveSmsOperatingMode,
} from './SMSConfigurationValidator.js';
import type {
  ProviderBalanceResult,
  ProviderDlrResult,
  ProviderSendResult,
  ProviderSenderIdsResult,
  SMSProvider,
  SendSmsRequest,
} from './types.js';

const REQUEST_TIMEOUT_MS = 8000;

export function parseBhashSendResponse(rawBody: string): {
  accepted: boolean;
  providerMessageId?: string;
  permanentFailure: boolean;
  errorCode?: string;
  errorMessage?: string;
} {
  const trimmed = rawBody.trim();
  const lower = trimmed.toLowerCase();

  if (!trimmed) {
    return {
      accepted: false,
      permanentFailure: false,
      errorCode: 'EMPTY_RESPONSE',
      errorMessage: 'Empty response received from BHASH gateway.',
    };
  }

  // Known BHASH error signatures (never leak raw sensitive strings)
  if (lower.includes('username/password') || lower.includes('invalid user') || lower.includes('authentication')) {
    return {
      accepted: false,
      permanentFailure: true,
      errorCode: 'BHASH_AUTH_FAILED',
      errorMessage: 'BHASH provider authentication failed.',
    };
  }
  if (lower.includes('insufficient') || lower.includes('low balance') || lower.includes('no credit')) {
    return {
      accepted: false,
      permanentFailure: true,
      errorCode: 'BHASH_INSUFFICIENT_CREDITS',
      errorMessage: 'Insufficient BHASH SMS credits.',
    };
  }
  if (lower.includes('invalid sender') || lower.includes('sender id')) {
    return {
      accepted: false,
      permanentFailure: true,
      errorCode: 'BHASH_INVALID_SENDER_ID',
      errorMessage: 'BHASH sender ID is not active or rejected.',
    };
  }
  if (lower.includes('template') || lower.includes('dlt') || lower.includes('scrub')) {
    return {
      accepted: false,
      permanentFailure: true,
      errorCode: 'BHASH_DLT_MISMATCH',
      errorMessage: 'DLT template mismatch or scrubbing rejection by operator.',
    };
  }
  const sanitizedPreview = trimmed
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\b\d{4,8}\b/g, '****')
    .slice(0, 120);

  if (lower.includes('error') || lower.includes('fail') || lower.includes('invalid')) {
    return {
      accepted: false,
      permanentFailure: true,
      errorCode: 'BHASH_PROVIDER_REJECTED',
      errorMessage: `BHASH rejected SMS: ${sanitizedPreview}`,
    };
  }

  // BHASH commonly returns "S.<msgid>" (optionally with trailing text), numeric ID, or "OK <id>"
  const sPrefix = /^S\.([A-Za-z0-9_-]+)/i.exec(trimmed);
  if (sPrefix?.[1]) {
    return {
      accepted: true,
      providerMessageId: `S.${sPrefix[1]}`,
      permanentFailure: false,
    };
  }
  if (/^\d{5,}$/.test(trimmed)) {
    return {
      accepted: true,
      providerMessageId: trimmed,
      permanentFailure: false,
    };
  }
  if (/^ok[:\s]+[A-Za-z0-9_.-]+/i.test(trimmed)) {
    const idMatch = trimmed.split(/[:\s]+/).slice(1).join('').slice(0, 64);
    return {
      accepted: true,
      providerMessageId: idMatch || 'OK',
      permanentFailure: false,
    };
  }
  if (/\b(?:sent successfully|message sent|submitted|accepted)\b/i.test(trimmed)) {
    return {
      accepted: true,
      providerMessageId: trimmed.replace(/\s+/g, ' ').slice(0, 64),
      permanentFailure: false,
    };
  }

  return {
    accepted: false,
    permanentFailure: false,
    errorCode: 'BHASH_UNRECOGNIZED_RESPONSE',
    errorMessage: `Unexpected BHASH response: ${sanitizedPreview}`,
  };
}

export function mapBhashDlrStatus(rawBody: string): {
  internalStatus: ProviderDlrResult['internalStatus'];
  isTerminal: boolean;
  errorCode?: string;
} {
  const lower = rawBody.trim().toLowerCase();
  if (!lower) {
    return { internalStatus: 'UNKNOWN_DELIVERY', isTerminal: false, errorCode: 'DLR_EMPTY' };
  }
  // Check negative/undelivered states BEFORE positive substrings ("undelivered" contains "deliv")
  if (
    lower.includes('undeliv') ||
    lower.includes('not deliv') ||
    lower.includes('fail') ||
    lower.includes('reject') ||
    lower.includes('expired') ||
    lower.includes('dnd') ||
    lower.includes('absent')
  ) {
    return { internalStatus: 'FAILED', isTerminal: true, errorCode: 'DLR_UNDELIVERED' };
  }
  if (/^deliv(?:ered|rd)$/.test(lower)) {
    return { internalStatus: 'DELIVERED', isTerminal: true };
  }
  if (lower.includes('submit') || lower.includes('sent') || lower.includes('wait') || lower.includes('pending')) {
    return { internalStatus: 'API_ACCEPTED', isTerminal: false };
  }
  return { internalStatus: 'UNKNOWN_DELIVERY', isTerminal: false, errorCode: 'DLR_UNMAPPED' };
}

export class BhashSMSProvider implements SMSProvider {
  readonly name = 'BHASH' as const;

  async sendSms(input: SendSmsRequest): Promise<ProviderSendResult> {
    const phone10 = normalizeIndianMobile10(input.phone10);
    if (!phone10) {
      return {
        accepted: false,
        simulated: false,
        provider: 'BHASH',
        permanentFailure: true,
        errorCode: 'INVALID_MOBILE_NUMBER',
        errorMessage: 'Recipient phone must be a valid 10-digit Indian mobile number.',
      };
    }

    const mode = resolveSmsOperatingMode();
    if (mode === 'DEVELOPMENT_MOCK') {
      const simId = `SIM.${Date.now()}.${Math.floor(1000 + Math.random() * 9000)}`;
      logger.info(
        {
          provider: 'BHASH_TEST_ADAPTER',
          mode,
          templateKey: input.templateKey,
          senderId: input.senderId,
          recipient: maskIndianMobile(phone10),
          providerMessageId: simId,
        },
        'Simulated SMS dispatch (SMS_ENABLED=false; no credits consumed)',
      );
      return {
        accepted: true,
        simulated: true,
        provider: 'BHASH_TEST_ADAPTER',
        providerMessageId: simId,
        rawStatus: 'SIMULATED_ACCEPTED',
      };
    }

    const liveGate = SMSConfigurationValidator.assertCanSendLive(phone10);
    if (!liveGate.allowed) {
      return {
        accepted: false,
        simulated: false,
        provider: 'BHASH',
        permanentFailure: true,
        errorCode: 'SMS_CONFIG_INCOMPLETE',
        errorMessage: liveGate.reason ?? 'BHASH gateway configuration incomplete.',
      };
    }

    const allowedDropIds = new Set([
      APPROVED_BHASH_TEMPLATE_IDS.SAMPLE_DROP_OTP,
      '1777179748968520000',
    ]);
    const validTemplateId =
      input.templateKey === 'SAMPLE_DROP_OTP'
        ? allowedDropIds.has(input.dltTemplateId ?? '')
        : input.dltTemplateId === APPROVED_BHASH_TEMPLATE_IDS[input.templateKey];
    if (input.senderId !== 'PATHLI' || !input.dltTemplateId || !validTemplateId) {
      return {
        accepted: false,
        simulated: false,
        provider: 'BHASH',
        permanentFailure: true,
        errorCode: 'DLT_MAPPING_INVALID',
        errorMessage: `Invalid sender or DLT template ID for ${input.templateKey}.`,
      };
    }

    const apiUrl = env.BHASH_SMS_API_URL.trim();
    if (!isHttpsUrl(apiUrl)) {
      return {
        accepted: false,
        simulated: false,
        provider: 'BHASH',
        permanentFailure: true,
        errorCode: 'INSECURE_ENDPOINT',
        errorMessage: 'Production SMS requires a verified HTTPS BHASH endpoint.',
      };
    }

    // Avoid double URL-encoding if approved DLT content stores %27 for apostrophe (e.g. "We%27ll")
    const normalizedTextForQuery = input.text.replace(/%27/gi, "'");

    const params = new URLSearchParams({
      user: env.BHASH_USERNAME.trim(),
      pass: env.BHASH_PASSWORD ?? '',
      sender: input.senderId,
      phone: phone10,
      text: normalizedTextForQuery,
      priority: env.BHASH_PRIORITY || 'ndnd',
      stype: env.BHASH_SMS_TYPE || 'normal',
    });

    try {
      const target = new URL(apiUrl);
      if(target.protocol!=='https:'||target.username||target.password) throw new Error('Invalid provider endpoint');
      target.search = params.toString();

      const response = await fetch(target.toString(), {
        method: 'GET',
        redirect: 'error', signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      const bodyText = await response.text();
      if (!response.ok) {
        return {
          accepted: false,
          simulated: false,
          provider: 'BHASH',
          permanentFailure: response.status >= 400 && response.status < 500,
          errorCode: `HTTP_${response.status}`,
          errorMessage: `BHASH HTTP error ${response.status}.`,
        };
      }

      const parsed = parseBhashSendResponse(bodyText);
      logger.info(
        {
          provider: 'BHASH',
          mode,
          templateKey: input.templateKey,
          recipient: maskIndianMobile(phone10),
          accepted: parsed.accepted,
          providerMessageId: parsed.providerMessageId,
          errorCode: parsed.errorCode,
          errorMessage: parsed.accepted ? undefined : parsed.errorMessage,
        },
        'BHASH SMS dispatch attempted',
      );
      return {
        accepted: parsed.accepted,
        simulated: false,
        provider: 'BHASH',
        providerMessageId: parsed.providerMessageId,
        rawStatus: parsed.accepted ? 'API_ACCEPTED' : parsed.errorCode,
        permanentFailure: parsed.permanentFailure,
        errorCode: parsed.errorCode,
        errorMessage: parsed.errorMessage,
      };
    } catch (err) {
      const isTimeout =
        err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
      logger.warn(
        {
          provider: 'BHASH',
          templateKey: input.templateKey,
          recipient: maskIndianMobile(phone10),
          isTimeout,
          errorName: err instanceof Error ? err.name : 'UnknownError',
        },
        'BHASH network request failed',
      );
      return {
        accepted: false,
        simulated: false,
        provider: 'BHASH',
        ambiguousTimeout: isTimeout,
        permanentFailure: false,
        errorCode: isTimeout ? 'PROVIDER_TIMEOUT' : 'PROVIDER_NETWORK_ERROR',
        errorMessage: isTimeout
          ? 'BHASH request timed out (uncertain submission status).'
          : 'Network error communicating with BHASH.',
      };
    }
  }

  async checkBalance(): Promise<ProviderBalanceResult> {
    const checkedAt = new Date().toISOString();
    const mode = resolveSmsOperatingMode();
    if (mode === 'DEVELOPMENT_MOCK' || !env.BHASH_BALANCE_API_URL?.trim()) {
      return {
        available: false,
        simulated: true,
        checkedAt,
        errorCode: env.SMS_ENABLED ? 'BALANCE_URL_NOT_CONFIGURED' : 'MOCK_MODE_ACTIVE',
        errorMessage: env.SMS_ENABLED
          ? 'BHASH_BALANCE_API_URL is not configured.'
          : 'Running in mock mode (SMS_ENABLED=false); live credit check skipped.',
      };
    }
    const urlStr = env.BHASH_BALANCE_API_URL.trim();
    if (!isHttpsUrl(urlStr)) {
      return {
        available: false,
        simulated: false,
        checkedAt,
        errorCode: 'INSECURE_ENDPOINT',
        errorMessage: 'Balance endpoint must use HTTPS in production.',
      };
    }
    try {
      const target = new URL(urlStr);
      if(target.protocol!=='https:'||target.username||target.password) throw new Error('Invalid provider endpoint');
      target.search = new URLSearchParams({
        user: env.BHASH_USERNAME.trim(),
        pass: env.BHASH_PASSWORD ?? '',
      }).toString();
      const res = await fetch(target.toString(), { redirect: 'error', signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
      const raw = (await res.text()).trim();
      const numMatch = /(\d+(?:\.\d+)?)/.exec(raw);
      if (!res.ok || !numMatch) {
        return {
          available: false,
          simulated: false,
          checkedAt,
          errorCode: 'BALANCE_PARSE_FAILED',
          errorMessage: 'Unable to parse BHASH balance response.',
        };
      }
      return {
        available: true,
        simulated: false,
        credits: Number(numMatch[1]),
        checkedAt,
      };
    } catch {
      return {
        available: false,
        simulated: false,
        checkedAt,
        errorCode: 'BALANCE_CHECK_FAILED',
        errorMessage: 'Failed to reach BHASH balance endpoint.',
      };
    }
  }

  async getSenderIds(): Promise<ProviderSenderIdsResult> {
    const checkedAt = new Date().toISOString();
    const mode = resolveSmsOperatingMode();
    if (mode === 'DEVELOPMENT_MOCK' || !env.BHASH_SENDER_IDS_API_URL?.trim()) {
      return {
        available: false,
        simulated: true,
        senderIds: [],
        containsApprovedSender: false,
        checkedAt,
        errorCode: env.SMS_ENABLED ? 'SENDER_IDS_URL_NOT_CONFIGURED' : 'MOCK_MODE_ACTIVE',
        errorMessage:
          'PATHLI sender ID activation inside BHASH requires live account verification.',
      };
    }
    const urlStr = env.BHASH_SENDER_IDS_API_URL.trim();
    if (!isHttpsUrl(urlStr)) {
      return {
        available: false,
        simulated: false,
        senderIds: [],
        containsApprovedSender: false,
        checkedAt,
        errorCode: 'INSECURE_ENDPOINT',
        errorMessage: 'Sender IDs endpoint must use HTTPS in production.',
      };
    }
    try {
      const target = new URL(urlStr);
      if(target.protocol!=='https:'||target.username||target.password) throw new Error('Invalid provider endpoint');
      target.search = new URLSearchParams({
        user: env.BHASH_USERNAME.trim(),
        pass: env.BHASH_PASSWORD ?? '',
      }).toString();
      const res = await fetch(target.toString(), { redirect: 'error', signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
      const raw = (await res.text()).trim();
      const senderIds = raw
        .split(/[\s,;|\r\n]+/)
        .map((s) => s.trim())
        .filter((s) => /^[A-Za-z0-9]{3,12}$/.test(s));
      const approved = (env.BHASH_SENDER_ID || 'PATHLI').toUpperCase();
      return {
        available: res.ok,
        simulated: false,
        senderIds,
        containsApprovedSender: senderIds.map((s) => s.toUpperCase()).includes(approved),
        checkedAt,
      };
    } catch {
      return {
        available: false,
        simulated: false,
        senderIds: [],
        containsApprovedSender: false,
        checkedAt,
        errorCode: 'SENDER_IDS_FETCH_FAILED',
        errorMessage: 'Failed to reach BHASH sender IDs endpoint.',
      };
    }
  }

  async getDeliveryReport(input: {
    providerMessageId: string;
    phone10: string;
    msgtype?: 'ndnd' | 'dnd';
  }): Promise<ProviderDlrResult> {
    const mode = resolveSmsOperatingMode();
    if (mode === 'DEVELOPMENT_MOCK' || input.providerMessageId.startsWith('SIM.')) {
      return {
        queried: true,
        simulated: true,
        internalStatus: 'SIMULATED',
        rawStatus: 'SIMULATED_NO_CARRIER_DLR',
        isTerminal: true,
      };
    }
    const urlStr = env.BHASH_DELIVERY_REPORT_API_URL?.trim();
    if (!urlStr) {
      return {
        queried: false,
        simulated: false,
        internalStatus: 'UNKNOWN_DELIVERY',
        rawStatus: 'DLR_URL_NOT_CONFIGURED',
        isTerminal: false,
        errorCode: 'DLR_URL_NOT_CONFIGURED',
        errorMessage: 'BHASH_DELIVERY_REPORT_API_URL is not configured.',
      };
    }
    if (!isHttpsUrl(urlStr)) {
      return {
        queried: false,
        simulated: false,
        internalStatus: 'UNKNOWN_DELIVERY',
        rawStatus: 'INSECURE_DLR_URL',
        isTerminal: false,
        errorCode: 'INSECURE_ENDPOINT',
        errorMessage: 'Delivery report endpoint must use HTTPS in production.',
      };
    }
    try {
      const target = new URL(urlStr);
      if(target.protocol!=='https:'||target.username||target.password) throw new Error('Invalid provider endpoint');
      target.search = new URLSearchParams({
        user: env.BHASH_USERNAME.trim(),
        msgid: input.providerMessageId,
        ...(input.phone10 ? { phone: input.phone10 } : {}),
        msgtype: input.msgtype || (env.BHASH_PRIORITY === 'dnd' ? 'dnd' : 'ndnd'),
      }).toString();
      const res = await fetch(target.toString(), { redirect: 'error', signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
      const raw = (await res.text()).trim();
      const mapped = mapBhashDlrStatus(res.ok ? raw : '');
      return {
        queried: res.ok,
        simulated: false,
        internalStatus: mapped.internalStatus,
        rawStatus: res.ok ? mapped.internalStatus : 'DLR_HTTP_ERROR',
        isTerminal: mapped.isTerminal,
        deliveredAt: mapped.internalStatus === 'DELIVERED' ? new Date() : undefined,
        errorCode: mapped.errorCode,
      };
    } catch {
      return {
        queried: false,
        simulated: false,
        internalStatus: 'UNKNOWN_DELIVERY',
        rawStatus: 'DLR_NETWORK_ERROR',
        isTerminal: false,
        errorCode: 'DLR_NETWORK_ERROR',
        errorMessage: 'Network error polling delivery report.',
      };
    }
  }
}

export const bhashSmsProvider = new BhashSMSProvider();
