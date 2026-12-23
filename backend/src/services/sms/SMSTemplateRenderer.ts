import type { RenderedSmsTemplate, SmsTemplateDefinition } from './types.js';
import type { ISmsTemplateVariableDef } from '../../models/SmsNotification.js';

const PLACEHOLDER_REGEX = /\{#(alp|num|var)#\}/gi;
const URL_REGEX = /(https?:\/\/[^\s]+|www\.[^\s]+)/gi;
const ALLOWED_URL_PREFIXES = ['www.pathline.in', 'https://pathline.in', 'https://www.pathline.in'];

function sanitizeVariable(value: string | number, def: ISmsTemplateVariableDef): string {
  const str = String(value ?? '').trim();
  if (!str) {
    throw new Error(`Missing required DLT variable "${def.name}".`);
  }
  if (def.type === 'NUM') {
    if (!/^\d+$/.test(str)) {
      throw new Error(`DLT variable "${def.name}" must be numeric ({#num#}).`);
    }
    if (str.length > def.maxLength) {
      throw new Error(`DLT variable "${def.name}" exceeds max length ${def.maxLength}.`);
    }
    return str;
  }
  // Alphanumeric/URL variable: remove control characters and prevent literal placeholder injection
  const cleaned = str.replace(/[\r\n\t]+/g, ' ').replace(/\{#[^}]+#\}/g, '').trim();
  if (!cleaned) {
    throw new Error(`DLT variable "${def.name}" contains no valid alphanumeric content.`);
  }
  return cleaned.length > def.maxLength ? cleaned.slice(0, def.maxLength).trim() : cleaned;
}

function validateUrlsInRenderedText(renderedText: string): void {
  const urls = renderedText.match(URL_REGEX) ?? [];
  for (const rawUrl of urls) {
    const clean = rawUrl.replace(/[.,;!?)]+$/, '');
    const isAllowed = ALLOWED_URL_PREFIXES.some(
      (prefix) => clean === prefix || clean.startsWith(`${prefix}/`) || clean.startsWith(`${prefix}?`),
    );
    if (!isAllowed) {
      throw new Error(`Non-whitelisted URL "${clean}" is prohibited by DLT compliance rules.`);
    }
  }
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
    if (!template.dltTemplateId.trim()) {
      missingRequirements.push(`DLT_TEMPLATE_${template.key} template ID is not configured.`);
    }

    const allowSimulation = Boolean(options?.allowTestSimulationWithoutDltMapping);
    if (!allowSimulation && missingRequirements.length > 0) {
      throw new Error(missingRequirements.join(' '));
    }

    let renderedText = '';
    let isSimulatedFallbackContent = false;

    if (template.approvedContent.trim()) {
      const tokens = Array.from(template.approvedContent.matchAll(PLACEHOLDER_REGEX));
      if (tokens.length > template.variables.length) {
        throw new Error(
          `Template ${template.key} contains ${tokens.length} DLT placeholders but only ${template.variables.length} variable definitions.`,
        );
      }
      let cursor = 0;
      let idx = 0;
      let built = '';
      for (const match of tokens) {
        const matchIndex = match.index ?? 0;
        const placeholderTag = (match[1] ?? '').toUpperCase();
        const def = template.variables[idx];
        if (!def) {
          throw new Error(`Missing variable definition at index ${idx} for template ${template.key}.`);
        }
        if (placeholderTag !== 'VAR' && placeholderTag !== def.type) {
          throw new Error(
            `DLT placeholder type mismatch at variable "${def.name}" (${placeholderTag} vs ${def.type}).`,
          );
        }
        const rawVal = variables[def.name];
        const safeVal = sanitizeVariable(rawVal ?? '', def);
        built += template.approvedContent.slice(cursor, matchIndex) + safeVal;
        cursor = matchIndex + match[0].length;
        idx += 1;
      }
      built += template.approvedContent.slice(cursor);
      renderedText = built;
    } else {
      // Simulation-only structured summary for test mode while awaiting the remaining 6 exact DLT contents
      isSimulatedFallbackContent = true;
      const renderedParts = template.variables
        .map((def) => {
          const val = variables[def.name];
          if (val === undefined && !def.required) return null;
          return `${def.name}=${sanitizeVariable(val ?? '', def)}`;
        })
        .filter(Boolean);
      renderedText = `[SIMULATION:${template.key}] ${renderedParts.join(' | ')}`;
    }

    if (/\{#(alp|num|var)#\}/i.test(renderedText)) {
      throw new Error(`Unreplaced DLT placeholder detected in rendered output for ${template.key}.`);
    }

    if (!isSimulatedFallbackContent) {
      validateUrlsInRenderedText(renderedText);
    }

    return {
      templateKey: template.key,
      dltTemplateName: template.dltTemplateName,
      dltTemplateId: template.dltTemplateId,
      senderId: template.senderId || 'PATHLI',
      renderedText,
      containsOtp: template.key === 'SAMPLE_PICK_OTP' || template.key === 'SAMPLE_DROP_OTP',
      isSimulatedFallbackContent,
      missingRequirements,
    };
  }
}
