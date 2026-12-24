import { TestModel, publicCatalogueFilter } from '../models/Catalogue.js';
export type ListingScope = {
  catalogueState?: string;
  performingLaboratoryIds?: readonly unknown[];
  coveredPincodes?: readonly string[];
  includedTestNames?: readonly string[];
  includedTestIds?: readonly unknown[];
  includedTestsConfig?: readonly { testId: unknown; isActive?: boolean }[];
};
export type BranchScope = { _id: unknown; state: string; pincodes?: readonly string[] };
export function componentIds(item: ListingScope) {
  return item.includedTestsConfig?.length
    ? item.includedTestsConfig.filter((c) => c.isActive !== false).map((c) => String(c.testId))
    : (item.includedTestIds ?? []).map(String);
}

// Older name-only packages require an unambiguous active test for every name.
export function componentKeys(item: ListingScope) {
  const ids = componentIds(item);
  if (ids.length || item.includedTestsConfig?.length) return ids;
  return (item.includedTestNames ?? []).map((name) => 'name:' + name.trim().toLowerCase());
}

// Fulfillment requires one branch capable of the entire basket line at the same PIN.
export function supportsListing(
  item: ListingScope,
  lab: BranchScope,
  pin: string | undefined,
  tests: ReadonlyMap<string, ListingScope>,
) {
  const applicable = (scope: ListingScope, code?: string) =>
    (!scope.catalogueState || scope.catalogueState.toLowerCase() === lab.state.toLowerCase()) &&
    (!scope.performingLaboratoryIds?.length ||
      scope.performingLaboratoryIds.some((id) => String(id) === String(lab._id))) &&
    (!scope.coveredPincodes?.length || (!!code && scope.coveredPincodes.includes(code)));
  const ids = componentKeys(item);
  if (item.includedTestsConfig?.length && !ids.length) return false;
  const check = (code?: string) =>
    applicable(item, code) &&
    ids.every((id) => {
      const test = tests.get(id);
      return !!test && applicable(test, code);
    });
  return pin
    ? !!lab.pincodes?.includes(pin) && check(pin)
    : lab.pincodes?.length
      ? lab.pincodes.some(check)
      : check();
}

export async function loadComponents(items: ListingScope[]) {
  const keys = [...new Set(items.flatMap(componentKeys))];
  const ids = keys.filter((k) => !k.startsWith('name:'));
  const names = keys.filter((k) => k.startsWith('name:')).map((k) => k.slice(5));
  const rows = keys.length
    ? await TestModel.find({
        ...publicCatalogueFilter,
        isActive: true,
        $or: [
          { _id: { $in: ids } },
          ...(names.length
            ? [
                {
                  name: {
                    $in: names.map(
                      (n) => new RegExp('^' + n.replace(/[.*+?^{}$()|[\]\\]/g, '\\$&') + '$', 'i'),
                    ),
                  },
                },
              ]
            : []),
        ],
      })
        .select('catalogueState performingLaboratoryIds coveredPincodes name')
        .lean()
    : [];
  const result = new Map(rows.map((t) => [String(t._id), t]));
  const seen = new Set<string>();
  for (const t of rows) {
    const key = 'name:' + t.name.trim().toLowerCase();
    if (seen.has(key)) result.delete(key);
    else result.set(key, t);
    seen.add(key);
  }
  return result;
}
