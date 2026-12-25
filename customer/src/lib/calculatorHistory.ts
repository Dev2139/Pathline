export const HEALTH_CALCULATOR_HISTORY_STORAGE_KEY = 'pathline_health_calculator_history_v1';
export const HEALTH_CALCULATOR_HISTORY_PREF_KEY = 'pathline_health_calculator_save_pref_v1';
export const HEALTH_CALCULATOR_HISTORY_RETENTION_DAYS = 7;

export interface CalculatorHistoryEntry {
  id: string;
  slug: string;
  name: string;
  resultSummary: string;
  timestamp: number;
  expiresAt: number;
  accountScope: string;
  formulaVersion?: string;
}

function getStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function isHistorySavingEnabled(): boolean {
  const storage = getStorage();
  if (!storage) return true;
  const val = storage.getItem(HEALTH_CALCULATOR_HISTORY_PREF_KEY);
  return val !== 'disabled';
}

export function setHistorySavingEnabled(enabled: boolean): void {
  const storage = getStorage();
  if (!storage) return;
  storage.setItem(HEALTH_CALCULATOR_HISTORY_PREF_KEY, enabled ? 'enabled' : 'disabled');
}

function readAllRaw(): CalculatorHistoryEntry[] {
  const storage = getStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(HEALTH_CALCULATOR_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    const valid = parsed.filter(
      (item): item is CalculatorHistoryEntry =>
        item &&
        typeof item.id === 'string' &&
        typeof item.slug === 'string' &&
        typeof item.name === 'string' &&
        typeof item.resultSummary === 'string' &&
        typeof item.timestamp === 'number' &&
        typeof item.expiresAt === 'number' &&
        item.expiresAt > now,
    );
    if (valid.length !== parsed.length) {
      storage.setItem(HEALTH_CALCULATOR_HISTORY_STORAGE_KEY, JSON.stringify(valid));
    }
    return valid;
  } catch {
    return [];
  }
}

export function getCalculatorHistory(accountScope = 'guest'): CalculatorHistoryEntry[] {
  return readAllRaw()
    .filter((entry) => entry.accountScope === accountScope)
    .sort((a, b) => b.timestamp - a.timestamp);
}

export function saveCalculatorHistory(input: {
  slug: string;
  name: string;
  resultSummary: string;
  accountScope?: string;
  formulaVersion?: string;
}): CalculatorHistoryEntry | null {
  if (!isHistorySavingEnabled()) return null;
  const storage = getStorage();
  if (!storage) return null;
  const now = Date.now();
  const expiresAt = now + HEALTH_CALCULATOR_HISTORY_RETENTION_DAYS * 24 * 60 * 60 * 1000;
  const entry: CalculatorHistoryEntry = {
    id: `${input.slug}-${now}-${Math.random().toString(36).slice(2, 7)}`,
    slug: input.slug,
    name: input.name,
    resultSummary: input.resultSummary,
    timestamp: now,
    expiresAt,
    accountScope: input.accountScope || 'guest',
    formulaVersion: input.formulaVersion,
  };
  const next = [entry, ...readAllRaw()].slice(0, 50);
  try {
    storage.setItem(HEALTH_CALCULATOR_HISTORY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    return null;
  }
  return entry;
}

export function deleteCalculatorHistoryEntry(id: string, accountScope = 'guest'): void {
  const storage = getStorage();
  if (!storage) return;
  const next = readAllRaw().filter(
    (entry) => !(entry.id === id && entry.accountScope === accountScope),
  );
  storage.setItem(HEALTH_CALCULATOR_HISTORY_STORAGE_KEY, JSON.stringify(next));
}

export function clearCalculatorHistory(accountScope?: string): void {
  const storage = getStorage();
  if (!storage) return;
  if (!accountScope) {
    storage.removeItem(HEALTH_CALCULATOR_HISTORY_STORAGE_KEY);
    return;
  }
  const next = readAllRaw().filter((entry) => entry.accountScope !== accountScope);
  storage.setItem(HEALTH_CALCULATOR_HISTORY_STORAGE_KEY, JSON.stringify(next));
}
