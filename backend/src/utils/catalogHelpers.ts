import sanitizeHtml from 'sanitize-html';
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

export function sanitizeCatalogHtml(input:string):string{
 return sanitizeHtml(input,{
 allowedTags:['b','strong','i','em','u','del','s','strike','font','span','div','p','br','h1','h2','h3','ul','ol','li','a'],
 allowedAttributes:{a:['href'],font:['color','size'],'*':['style','align']},
 allowedSchemes:['https','http','mailto'],allowProtocolRelative:false,
 allowedStyles:{'*':{'text-align':[/^(left|right|center|justify)$/],color:[/^#[a-f0-9]{3,8}$/i,/^rgb\([0-9, ]+\)$/],'font-size':[/^\d{1,2}px$/],'font-weight':[/^(bold|[1-9]00)$/],'font-style':[/^italic$/],'text-decoration':[/^(underline|line-through)$/]}}
 })
}

export function formatCurrencyInr(paise: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(paise / 100));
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
      const key = `${(p.parameterCode || p.name).toLowerCase().trim()}::${spec}::${p.methodology?.trim().toLowerCase()??""}`;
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
    matchingLabs: Array<{
      _id: unknown;
      name: string;
      city: string;
      state: string;
      reportTurnaroundHours: number;
    }>;
  },
) {
  const cityQuery = options.city?.trim();
  const lab = options.matchingLabs[0];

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
      homeCollectionAvailable: pkg.homeCollection,
      labVisitAvailable: pkg.labVisitAvailable ?? true,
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
