import { expect, it, vi } from 'vitest';
import { LaboratoryModel } from '../src/models/Partner.js';
import { UserModel } from '../src/models/User.js';
import { OTPService } from '../src/services/sms/OTPService.js';
import { env, readDropSettings } from '../src/config/env.js';

it('isolates invalid lab settings from API startup and accepts explicit time offsets', () => {
  const settings = { LAB_DROP_OTP_TEST_MODE: 'true', LAB_DROP_OTP_TEST_MOBILE: '+919000000055' };
  expect(readDropSettings({ ...settings, LAB_DROP_OTP_TEST_UNTIL: '2026-12-31T18:30:00+05:30' })
    .LAB_DROP_OTP_TEST_MODE).toBe(true);
  const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  try {
    for (const invalid of [{ LAB_DROP_OTP_TEST_UNTIL: 'invalid' }, { LAB_DROP_OTP_TEST_MOBILE: '' }]) {
      expect(readDropSettings({ ...settings, ...invalid }).LAB_DROP_OTP_TEST_MODE).toBe(false);
    }
    expect(JSON.stringify(log.mock.calls)).not.toContain(settings.LAB_DROP_OTP_TEST_MOBILE);
  } finally {
    log.mockRestore();
  }
});
import { usesTestReceiver } from '../src/services/sms/dropContext.js';

it('requires an expiry for all-lab routing on production builds', () => {
  const original = { ...env };
  try {
    env.NODE_ENV = 'staging';
    env.LAB_DROP_OTP_TEST_UNTIL = '';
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

it('reserves test receiver routing for controlled bookings in production', async () => {
  const original = { ...env };
  const lookup = (row: unknown) => ({ select: () => ({ lean: async () => row }) });
  vi.spyOn(LaboratoryModel, 'findById').mockReturnValue(lookup({ name: 'Lab' }) as never);
  vi.spyOn(UserModel, 'findOne').mockReturnValue(lookup(null) as never);
  const resolve = (isInternalTest=false) => OTPService['resolveAuthorizedRecipient']({
    purpose: 'SAMPLE_DROPOFF',
    actorId: 'collector',
    booking: { isInternalTest, assignedAgentId: 'collector', status: 'SAMPLE_IN_TRANSIT', laboratoryId: 'lab' },
  });
  try {
    env.NODE_ENV = 'production';
    Object.assign(env, readDropSettings({
      LAB_DROP_OTP_TEST_MODE: ' TRUE ',
      LAB_DROP_OTP_TEST_ALL_LABS: '"true"',
      LAB_DROP_OTP_TEST_MOBILE: '+91 9000000055',
      LAB_DROP_OTP_TEST_UNTIL: new Date(Date.now() + 60000).toISOString(),
    }));
    await expect(resolve()).rejects.toMatchObject({code:'LAB_RECEIVER_PHONE_MISSING',statusCode:422});
    await expect(resolve(true)).resolves.toMatchObject({ phone10: '9000000055', testReceiver: true });
    env.LAB_DROP_OTP_TEST_UNTIL = new Date(0).toISOString();
    await expect(resolve()).rejects.toMatchObject({ code: 'TEST_RECEIVER_EXPIRED', statusCode: 422 });
    env.LAB_DROP_OTP_TEST_UNTIL = '';
    await expect(resolve()).rejects.toMatchObject({ code: 'TEST_RECEIVER_INVALID', statusCode: 503 });
    env.LAB_DROP_OTP_TEST_MODE = false;
    await expect(resolve()).rejects.toMatchObject({ code: 'LAB_RECEIVER_PHONE_MISSING', statusCode: 422 });
  } finally {
    Object.assign(env, original);
    vi.restoreAllMocks();
  }
});
