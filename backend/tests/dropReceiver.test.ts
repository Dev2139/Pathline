import { expect, it } from 'vitest';
import { env } from '../src/config/env.js';
import { usesTestReceiver } from '../src/services/sms/dropContext.js';

it('limits all-lab routing to explicit non-production test runs', () => {
  const original = { ...env };
  try {
    env.NODE_ENV = 'staging';
    env.LAB_DROP_OTP_TEST_MODE = true;
    env.LAB_DROP_OTP_TEST_ALL_LABS = true;
    expect(usesTestReceiver({})).toBe(true);
    expect(usesTestReceiver({ isInternalTest: false })).toBe(true);
    env.LAB_DROP_OTP_TEST_MODE = false;
    expect(usesTestReceiver({})).toBe(false);
    env.LAB_DROP_OTP_TEST_MODE = true;
    env.NODE_ENV = 'production';
    expect(usesTestReceiver({})).toBe(false);
    env.NODE_ENV = 'staging';
    env.LAB_DROP_OTP_TEST_ALL_LABS = false;
    expect(usesTestReceiver({})).toBe(false);
    expect(usesTestReceiver({ isInternalTest: true })).toBe(true);
  } finally {
    Object.assign(env, original);
  }
});
