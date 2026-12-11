import { describe, expect, it } from 'vitest';
import { indianPhoneSchema, pincodeSchema } from './index.js';

describe('Indian validation schemas', () => {
  it('accepts valid 10-digit Indian mobile numbers', () => {
    expect(indianPhoneSchema.safeParse('9876543210').success).toBe(true);
    expect(indianPhoneSchema.safeParse('1234567890').success).toBe(false);
  });

  it('accepts valid 6-digit Indian PIN codes', () => {
    expect(pincodeSchema.safeParse('400001').success).toBe(true);
    expect(pincodeSchema.safeParse('000001').success).toBe(false);
  });
});
