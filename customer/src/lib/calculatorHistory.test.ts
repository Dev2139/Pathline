import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  HEALTH_CALCULATOR_HISTORY_RETENTION_DAYS,
  HEALTH_CALCULATOR_HISTORY_STORAGE_KEY,
  clearCalculatorHistory,
  deleteCalculatorHistoryEntry,
  getCalculatorHistory,
  saveCalculatorHistory,
  setHistorySavingEnabled,
} from './calculatorHistory';

describe('calculatorHistory (browser-local 7-day storage)', () => {
  const store = new Map<string, string>();
  const mockLocalStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => store.clear(),
    key: () => null,
    length: 0,
  };

  beforeEach(() => {
    store.clear();
    vi.stubGlobal('window', { localStorage: mockLocalStorage });
    setHistorySavingEnabled(true);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('saves, isolates by accountScope, and deletes individual entries', () => {
    const a = saveCalculatorHistory({
      slug: 'bmi',
      name: 'BMI Calculator',
      resultSummary: 'BMI 24.2 • Normal (WHO)',
      accountScope: 'user-a',
    });
    saveCalculatorHistory({
      slug: 'prediabetes-risk',
      name: 'Prediabetes Risk',
      resultSummary: 'IDRS 30 • Moderate Risk',
      accountScope: 'user-b',
    });
    expect(getCalculatorHistory('user-a')).toHaveLength(1);
    expect(getCalculatorHistory('user-b')).toHaveLength(1);
    deleteCalculatorHistoryEntry(a!.id, 'user-a');
    expect(getCalculatorHistory('user-a')).toHaveLength(0);
    expect(getCalculatorHistory('user-b')).toHaveLength(1);
  });

  it('automatically removes expired entries older than 7 days', () => {
    const expired = {
      id: 'old-1',
      slug: 'bmi',
      name: 'BMI Calculator',
      resultSummary: 'BMI 22.0',
      timestamp: Date.now() - (HEALTH_CALCULATOR_HISTORY_RETENTION_DAYS + 1) * 86400000,
      expiresAt: Date.now() - 1000,
      accountScope: 'user-a',
    };
    mockLocalStorage.setItem(HEALTH_CALCULATOR_HISTORY_STORAGE_KEY, JSON.stringify([expired]));
    expect(getCalculatorHistory('user-a')).toHaveLength(0);
  });

  it('respects opt-out preference and clearCalculatorHistory', () => {
    setHistorySavingEnabled(false);
    expect(
      saveCalculatorHistory({ slug: 'bmi', name: 'BMI', resultSummary: '22', accountScope: 'u1' }),
    ).toBeNull();
    setHistorySavingEnabled(true);
    saveCalculatorHistory({ slug: 'bmi', name: 'BMI', resultSummary: '22', accountScope: 'u1' });
    clearCalculatorHistory('u1');
    expect(getCalculatorHistory('u1')).toHaveLength(0);
  });
});
