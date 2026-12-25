import type { IHealthPackage, ITest } from '../models/Catalogue.js';

export type LeanTestInput = Pick<
  ITest,
  | 'name'
  | 'slug'
  | 'code'
  | 'shortDescription'
  | 'aboutTest'
  | 'clinicalPurpose'
  | 'whatItMeasures'
  | 'sampleType'
  | 'fastingRequired'
  | 'fastingHours'
  | 'preparation'
  | 'reportTurnaroundHours'
  | 'parameterCount'
  | 'parameters'
  | 'parameterGroups'
  | 'isActive'
> & { _id: unknown };

export type LeanPackageInput = Pick<
  IHealthPackage,
  | 'name'
  | 'includedTestNames'
  | 'includedTestIds'
  | 'includedTestsConfig'
  | 'pricePaise'
  | 'mrpPaise'
  | 'collectionChargesPaise'
  | 'homeCollection'
  | 'labVisitAvailable'
  | 'reportTurnaroundHours'
  | 'fastingRequired'
  | 'fastingHours'
  | 'preparation'
  | 'laboratoryName'
  | 'locationOfferings'
  | 'isActive'
>;

const ALLOWED_TAGS = new Set([
  'b',
  'strong',
  'i',
  'em',
  'u',
  'del',
  's',
  'strike',
  'font',
  'span',
  'div',
  'p',
  'br',
  'h1',
  'h2',
  'h3',
  'ul',
  'ol',
  'li',
  'a',
]);

const VOID_TAGS = new Set(['br']);

const BLOCKED_CONTENT_TAGS =
  /<(script|style|iframe|object|embed|noscript|template|svg|math|form)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;

const COLOR_VALUE_REGEX = /^(#[a-f0-9]{3,8}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\))$/i;

const ALLOWED_STYLE_RULES: Record<string, RegExp> = {
  'text-align': /^(left|right|center|justify)$/i,
  color: COLOR_VALUE_REGEX,
  'font-size': /^\d{1,2}px$/i,
  'font-weight': /^(bold|[1-9]00)$/i,
  'font-style': /^italic$/i,
  'text-decoration': /^(underline|line-through)$/i,
};

function decodeBasicHtmlEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);?/gi, (_m, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&#([0-9]+);?/g, (_m, dec) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&colon;/gi, ':')
    .replace(/&tab;/gi, '\t')
    .replace(/&newline;/gi, '\n')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&apos;|&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>');
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function sanitizeHref(rawValue: string): string | null {
  const decoded = Array.from(decodeBasicHtmlEntities(rawValue))
    .filter(char => char.charCodeAt(0) > 31 && char.charCodeAt(0) !== 127 && !/\s/.test(char))
    .join('');
  if (!decoded) return null;
  if (decoded.startsWith('//')) return null;
  if (decoded.startsWith('#') || (decoded.startsWith('/') && !decoded.startsWith('//'))) {
    return rawValue.trim();
  }
  const lower = decoded.toLowerCase();
  if (lower.startsWith('https://') || lower.startsWith('http://') || lower.startsWith('mailto:')) {
    return rawValue.trim();
  }
  return null;
}

function sanitizeStyleAttribute(rawStyle: string): string | null {
  const cleanDecls: string[] = [];
  for (const part of rawStyle.split(';')) {
    const idx = part.indexOf(':');
    if (idx <= 0) continue;
    const prop = part.slice(0, idx).trim().toLowerCase();
    const val = part.slice(idx + 1).trim();
    const matcher = ALLOWED_STYLE_RULES[prop];
    if (matcher && matcher.test(val)) {
      cleanDecls.push(`${prop}:${val}`);
    }
  }
  return cleanDecls.length > 0 ? cleanDecls.join(';') : null;
}

function sanitizeAttributes(tagName: string, attrSource: string): string {
  const kept: string[] = [];
  const attrRegex = /([a-zA-Z_:][\w:.-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match: RegExpExecArray | null;
  while ((match = attrRegex.exec(attrSource)) !== null) {
    const attrName = (match[1] ?? '').toLowerCase();
    const rawVal = match[2] ?? match[3] ?? match[4] ?? '';
    if (!attrName || attrName.startsWith('on')) continue;

    if (attrName === 'style') {
      const safeStyle = sanitizeStyleAttribute(rawVal);
      if (safeStyle) kept.push(`style="${escapeHtmlAttr(safeStyle)}"`);
    } else if (attrName === 'align' && /^(left|right|center|justify)$/i.test(rawVal.trim())) {
      kept.push(`align="${rawVal.trim().toLowerCase()}"`);
    } else if (tagName === 'a' && attrName === 'href') {
      const safeHref = sanitizeHref(rawVal);
      if (safeHref) kept.push(`href="${escapeHtmlAttr(safeHref)}"`);
    } else if (tagName === 'font' && attrName === 'color') {
      if (COLOR_VALUE_REGEX.test(rawVal.trim())) {
        kept.push(`color="${rawVal.trim()}"`);
      }
    } else if (tagName === 'font' && attrName === 'size') {
      if (/^[1-7]$/.test(rawVal.trim())) {
        kept.push(`size="${rawVal.trim()}"`);
      }
    }
  }
  return kept.length > 0 ? ` ${kept.join(' ')}` : '';
}

export function sanitizeCatalogHtml(input: string): string {
  if (!input) return '';
  let working = String(input).replace(/<!--[\s\S]*?-->/g, '');
  let prev: string;
  do {
    prev = working;
    working = working.replace(BLOCKED_CONTENT_TAGS, '');
  } while (working !== prev);

  return working.replace(/<\/?([a-zA-Z][a-zA-Z0-9:-]*)((?:\s+[^<>]*?)?)\/?\s*>/g, (full, rawTag, attrs) => {
    const tag = String(rawTag).toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) return '';
    if (full.startsWith('</')) {
      return VOID_TAGS.has(tag) ? '' : `</${tag}>`;
    }
    if (VOID_TAGS.has(tag)) {
      return `<${tag} />`;
    }
    const cleanAttrs = sanitizeAttributes(tag, String(attrs ?? ''));
    return `<${tag}${cleanAttrs}>`;
  });
}

export function formatCurrencyInr(paise: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: paise % 100 ? 2 : 0,
  }).format(paise / 100);
}

export function formatHoursText(hours?: number): string {
  if (!hours) return 'Verified upon booking';
  if (hours <= 12) return `Within ${hours} hours`;
  if (hours <= 24) return 'Within 24 hours';
  const days = Math.ceil(hours / 24);
  return `${days} working days`;
}

export function resolveFaqTemplateVariables(
  template: string,
  vars: {
    packageName: string;
    cityName: string;
    currentPricePaise: number;
    parameterCount: number;
    fastingRequired?: boolean;
    fastingHours?: number;
    reportTurnaroundHours?: number;
  },
): string {
  const fastingDuration = vars.fastingRequired
    ? vars.fastingHours
      ? `${vars.fastingHours} hours`
      : '8–12 hours'
    : 'Not required';
  const turnaround = formatHoursText(vars.reportTurnaroundHours);
  const priceText = formatCurrencyInr(vars.currentPricePaise);
  const cityText = vars.cityName.trim() || 'your selected serviceable location';

  return template
    .replace(/\{\{\s*packageName\s*\}\}/gi, vars.packageName)
    .replace(/\{\{\s*cityName\s*\}\}/gi, cityText)
    .replace(/\{\{\s*currentPrice\s*\}\}/gi, priceText)
    .replace(/\{\{\s*parameterCount\s*\}\}/gi, String(vars.parameterCount))
    .replace(/\{\{\s*fastingDuration\s*\}\}/gi, fastingDuration)
    .replace(/\{\{\s*reportTurnaroundTime\s*\}\}/gi, turnaround)
    .replace(/\{\{\s*[^}]+\s*\}\}/g, '');
}

export function computePackageComposition(
  pkg: Pick<IHealthPackage, 'name' | 'includedTestNames' | 'includedTestIds' | 'includedTestsConfig'>,
  tests: LeanTestInput[],
) {
  const byId = new Map(tests.map((t) => [String(t._id), t]));
  const configRows = (pkg.includedTestsConfig ?? [])
    .filter((c) => c.isActive)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  const orderedTests: LeanTestInput[] = [];
  if (configRows.length > 0) {
    for (const row of configRows) {
      const found = byId.get(String(row.testId));
      if (found && found.isActive) orderedTests.push(found);
    }
  } else if (pkg.includedTestIds?.length) {
    for (const tid of pkg.includedTestIds) {
      const found = byId.get(String(tid));
      if (found && found.isActive) orderedTests.push(found);
    }
  } else {
    const sorted = [...tests].sort(
      (a, b) =>
        pkg.includedTestNames.findIndex((n) => n.toLowerCase() === a.name.toLowerCase()) -
        pkg.includedTestNames.findIndex((n) => n.toLowerCase() === b.name.toLowerCase()),
    );
    orderedTests.push(...sorted);
  }

  // Deduplicate overlapping analyte measurements across panels within the same specimen type
  const seenMeasurementKeys = new Set<string>();
  const specimenSet = new Set<string>();
  let fallbackCount = 0;

  const includedTests = orderedTests.map((test) => {
    if (test.sampleType) specimenSet.add(test.sampleType);

    const groupParams = (test.parameterGroups ?? [])
      .filter((g) => g.isActive)
      .sort((a, b) => a.displayOrder - b.displayOrder)
      .flatMap((g) =>
        (g.parameters ?? [])
          .filter((p) => p.isActive)
          .sort((a, b) => a.displayOrder - b.displayOrder),
      );
    const activeParams =
      groupParams.length > 0
        ? groupParams
        : (test.parameters ?? []).filter((p) => p.isActive).sort((a, b) => a.displayOrder - b.displayOrder);

    if(!activeParams.length)fallbackCount+=test.parameterCount||0;
    for (const p of activeParams) {
      const spec = (p.specimenType || test.sampleType || String(test._id)).toLowerCase().trim();
      const key = p.clinicalParameterId ?? `${(p.parameterCode || p.name).toLowerCase().trim()}::${spec}::${p.methodology?.trim().toLowerCase()??""}`;
      seenMeasurementKeys.add(key);
    }

    return {
      id: String(test._id),
      slug: test.slug,
      name: test.name,
      code: test.code,
      description: test.shortDescription || test.aboutTest || test.preparation,
      clinicalRelevance: test.clinicalPurpose || test.whatItMeasures || test.shortDescription,
      sampleType: test.sampleType,
      fastingRequired: test.fastingRequired,
      fastingHours: test.fastingHours,
      preparation: test.preparation,
      reportTurnaroundHours: test.reportTurnaroundHours,
      parameterCount: activeParams.length || test.parameterCount,
      parameters: activeParams.map((p) => p.name),
      parameterDetails: activeParams.map((p) => ({
        name: p.name,
        abbreviation: p.abbreviation,
        description: p.description,
        unit: p.unit,
        specimenType: p.specimenType || test.sampleType,
      })),
    };
  });

  const uniqueParameterCount = seenMeasurementKeys.size + fallbackCount;
  return {
    testCount: includedTests.length,
    totalRawParameterCount:includedTests.reduce((n,t)=>n+t.parameterCount,0),
    uniqueParameterCount,
    sampleTypes: Array.from(specimenSet),
    includedTests,
  };
}

export function resolvePackageOffering(
  pkg: Omit<LeanPackageInput, 'includedTestIds' | 'includedTestsConfig'>,
  options: {
    city?: string;
    collectionMethod?: 'HOME' | 'LAB_VISIT';
    universal?: boolean;
    matchingLabs: Array<{
      _id: unknown;
      name: string;
      city: string;
      state: string;
      reportTurnaroundHours: number;
    }>;
  },
) {
  const cityQuery = options.city?.trim() || options.matchingLabs[0]?.city;
  const now = Date.now();
  const restrictions = (pkg.locationOfferings ?? []).filter(row =>
    row.isActive && (!row.effectiveFrom || +row.effectiveFrom <= now) &&
    (!row.effectiveTo || +row.effectiveTo > now));
  const candidates = options.matchingLabs.map(branch => {
    const rules = options.universal
      ? []
      : restrictions.filter(row =>
          row.city.trim().toLowerCase() === (options.city?.trim() || branch.city || '').toLowerCase() &&
          (!row.state || row.state.trim().toLowerCase() === branch.state?.trim().toLowerCase()) &&
          (!row.laboratoryId || String(row.laboratoryId) === String(branch._id)));
    const allowed = options.universal || rules.every(row => row.availabilityStatus !== 'UNAVAILABLE');
    return {
      branch,
      home:
        allowed &&
        (options.universal ? true : pkg.homeCollection) &&
        rules.every(row => row.homeCollectionAvailable !== false),
      visit:
        allowed &&
        (options.universal ? true : pkg.labVisitAvailable !== false) &&
        rules.every(row => row.labVisitAvailable !== false),
    };
  });
  const selected = candidates.find(candidate => options.collectionMethod === 'LAB_VISIT'
    ? candidate.visit : options.collectionMethod === 'HOME' ? candidate.home : candidate.home || candidate.visit);
  const lab = selected?.branch ?? (options.universal ? options.matchingLabs[0] : undefined);

  if (options.universal && !lab) {
    return {
      available: pkg.pricePaise >= 100 && pkg.isActive,
      pricePaise: pkg.pricePaise,
      mrpPaise: pkg.mrpPaise,
      collectionChargesPaise: pkg.collectionChargesPaise ?? 0,
      homeCollectionAvailable: true,
      labVisitAvailable: true,
      reportTurnaroundHours: pkg.reportTurnaroundHours,
      fastingRequired: pkg.fastingRequired,
      fastingHours: pkg.fastingHours,
      preparation: pkg.preparation,
      laboratoryName: pkg.laboratoryName,
      city: cityQuery,
      state: undefined,
    };
  }

  if (cityQuery) {
    if (!lab) {
      return {
        available: false,
        pricePaise: pkg.pricePaise,
        mrpPaise: pkg.mrpPaise,
        collectionChargesPaise: pkg.collectionChargesPaise ?? 0,
        homeCollectionAvailable: false,
        labVisitAvailable: false,
        reportTurnaroundHours: pkg.reportTurnaroundHours,
        fastingRequired: pkg.fastingRequired,
        fastingHours: pkg.fastingHours,
        preparation: pkg.preparation,
        laboratoryName: pkg.laboratoryName,
        city: cityQuery,
        state: undefined,
      };
    }

    return {
      available: pkg.pricePaise >= 100 && pkg.isActive,
      pricePaise: pkg.pricePaise,
      mrpPaise: pkg.mrpPaise,
      collectionChargesPaise: pkg.collectionChargesPaise ?? 0,
      homeCollectionAvailable: Boolean(selected?.home),
      labVisitAvailable: Boolean(selected?.visit),
      reportTurnaroundHours: lab.reportTurnaroundHours || pkg.reportTurnaroundHours,
      fastingRequired: pkg.fastingRequired,
      fastingHours: pkg.fastingHours,
      preparation: pkg.preparation,
      laboratoryId: lab._id,
      laboratoryName: lab.name,
      city: lab.city,
      state: lab.state,
    };
  }

  return {
    available: pkg.pricePaise >= 100 && pkg.isActive && options.matchingLabs.length > 0,
    pricePaise: pkg.pricePaise,
    mrpPaise: pkg.mrpPaise,
    collectionChargesPaise: pkg.collectionChargesPaise ?? 0,
    homeCollectionAvailable: pkg.homeCollection,
    labVisitAvailable: pkg.labVisitAvailable ?? true,
    reportTurnaroundHours: pkg.reportTurnaroundHours,
    fastingRequired: pkg.fastingRequired,
    fastingHours: pkg.fastingHours,
    preparation: pkg.preparation,
    laboratoryName: lab?.name ?? pkg.laboratoryName,
    city: lab?.city ?? '',
    state: lab?.state,
  };
}
