import { describe, expect, it } from 'vitest';
import { discountPercent, formatInr, formatTurnaround } from './format';

describe('Customer portal formatting helpers', () => {
  it('formats paise into INR currency', () => {
    expect(formatInr(89910)).toContain('899.10');
    expect(formatInr(29900)).toContain('299');
  });

  it('computes valid discount percentage', () => {
    expect(discountPercent(100000, 75000)).toBe(25);
    expect(discountPercent(50000, 60000)).toBe(0);
  });

  it('formats turnaround hours cleanly', () => {
    expect(formatTurnaround(12)).toBe('12 hrs');
    expect(formatTurnaround(24)).toBe('24 hrs');
  });
});
