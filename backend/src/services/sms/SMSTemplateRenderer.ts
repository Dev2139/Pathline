import type { ISmsTemplateVariableDef } from '../../models/SmsNotification.js';
import { normalizeIndianMobile10 } from './SMSConfigurationValidator.js';
import type { RenderedSmsTemplate, SmsTemplateDefinition } from './types.js';

// Supports STPL & BHASH variable placeholders in exact order:
// {#alp#} (alphanumeric), {#num#} / {{1}} (numeric), {#cbn#} (callback phone), {#urg#} (URL)
const PLACEHOLDER_REGEX = /\{\{1\}\}|\{#(alp|num|cbn|urg|var)#\}/gi;
const URL_REGEX = /(https?:\/\/[^\s]+|www\.[^\s]+)/gi;
const ALLOWED_URL_PREFIXES = ['www.pathline.in', 'https://pathline.in', 'https://www.pathline.in'];

function isWhitelistedUrl(rawUrl: string): boolean {
  const clean = rawUrl.trim().replace(/[.,;!?)]+$/, '');
  return ALLOWED_URL_PREFIXES.some(
    (prefix) => clean === prefix || clean.startsWith(`${prefix}/`) || clean.startsWith(`${prefix}?`),
  );
}

function sanitizeVariable(value: string | number, def: ISmsTemplateVariableDef): string {
  const str = String(value ?? '').trim();
  if (!str) {
    throw new Error(`Missing required DLT variable "${def.name}".`);
  }

  if (def.type === 'NUM') {
    const pattern = def.allowDecimal ? /^\d+(?:\.\d{1,2})?$/ : /^\d+$/;
    if (!pattern.test(str)) {
      throw new Error(`DLT variable "${def.name}" must be numeric.`);
    }
    if (str.length > def.maxLength) {
      throw new Error(`DLT variable "${def.name}" exceeds max length ${def.maxLength}.`);
    }
    return str;
  }

  if (def.type === 'CBN') {
    const phone10 = normalizeIndianMobile10(str);
    if (!phone10) {
      throw new Error(
        `DLT callback variable "${def.name}" must be a valid 10-digit Indian phone number.`,
      );
    }
    return phone10.length > def.maxLength ? phone10.slice(0, def.maxLength) : phone10;
  }

  if (def.type === 'URG') {
    const cleanedUrl = str.replace(/[\r\n\t\s]+/g, '').replace(/\{\{?#|#\}\}?/g, '');
    if (!isWhitelistedUrl(cleanedUrl)) {
      throw new Error(`DLT URL variable "${def.name}" must use an approved Pathline domain.`);
    }
    if (cleanedUrl.length > def.maxLength) {
      throw new Error(`DLT URL variable "${def.name}" exceeds max length ${def.maxLength}.`);
    }
    return cleanedUrl;
  }

  // ALP variable: remove control characters and strip any DLT tag sequences
  const cleaned = str
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\{#[^}]+#\}/g, '')
    .replace(/\{\{1\}\}/g, '')
    .trim();
  if (!cleaned) {
    throw new Error(`DLT variable "${def.name}" contains no valid alphanumeric content.`);
  }
  return cleaned.length > def.maxLength ? cleaned.slice(0, def.maxLength).trim() : cleaned;
}

function validateUrlsInRenderedText(renderedText: string): void {
  const urls = renderedText.match(URL_REGEX) ?? [];
  for (const rawUrl of urls) {
    if (!isWhitelistedUrl(rawUrl)) {
      throw new Error(`Non-whitelisted URL "${rawUrl}" is prohibited by DLT compliance rules.`);
    }
  }
}

function tagMatchesVariableType(rawToken: string, captureGroup: string | undefined, expected: ISmsTemplateVariableDef['type']): boolean {
  if (rawToken === '{{1}}') {
    return expected === 'NUM';
  }
  const tag = (captureGroup ?? '').toUpperCase();
  if (!tag || tag === 'VAR') return true;
  return tag === expected;
}

export class SMSTemplateRenderer {
  static render(
    template: SmsTemplateDefinition,
    variables: Record<string, string | number | undefined>,
    options?: { allowTestSimulationWithoutDltMapping?: boolean },
  ): RenderedSmsTemplate {
    const missingRequirements: string[] = [];

    if (!template.enabled) {
      throw new Error(`Template ${template.key} is disabled.`);
    }

    if (!template.hasExactApprovedContent || !template.approvedContent.trim()) {
      missingRequirements.push(`Exact approved DLT content missing for ${template.key}.`);
    }
    if (!String(template.dltTemplateId ?? '').trim()) {
      missingRequirements.push(`DLT_TEMPLATE_${template.key} template ID is not configured.`);
    }

    const allowSimulation = Boolean(options?.allowTestSimulationWithoutDltMapping);
    if (!allowSimulation && missingRequirements.length > 0) {
      throw new Error(missingRequirements.join(' '));
    }

    const tokens = Array.from(template.approvedContent.matchAll(PLACEHOLDER_REGEX));
    if (tokens.length !== template.variables.length) {
      throw new Error(
        `Template ${template.key} has ${tokens.length} placeholders but ${template.variables.length} variable definitions.`,
      );
    }

    let cursor = 0;
    let idx = 0;
    let renderedText = '';
    for (const match of tokens) {
      const matchIndex = match.index ?? 0;
      const def = template.variables[idx];
      if (!def) {
        throw new Error(`Missing variable definition at index ${idx} for template ${template.key}.`);
      }
      if (!tagMatchesVariableType(match[0], match[1], def.type)) {
        throw new Error(
          `DLT placeholder type mismatch at variable "${def.name}" (${match[0]} vs ${def.type}).`,
        );
      }
      const rawVal = variables[def.name];
      const safeVal = sanitizeVariable(rawVal ?? '', def);
      renderedText += template.approvedContent.slice(cursor, matchIndex) + safeVal;
      cursor = matchIndex + match[0].length;
      idx += 1;
    }
    renderedText += template.approvedContent.slice(cursor);

    if (/\{\{1\}\}|\{#(?:alp|num|cbn|urg|var)#\}/i.test(renderedText)) {
      throw new Error(`Unreplaced DLT placeholder detected in rendered output for ${template.key}.`);
    }

    validateUrlsInRenderedText(renderedText);

    return {
      templateKey: template.key,
      dltTemplateName: template.dltTemplateName,
      dltTemplateId: String(template.dltTemplateId),
      senderId: template.senderId || 'PATHLI',
      renderedText,
      containsOtp: template.key === 'SAMPLE_PICK_OTP' || template.key === 'SAMPLE_DROP_OTP',
      isSimulatedFallbackContent: false,
      missingRequirements,
    };
  }
}
