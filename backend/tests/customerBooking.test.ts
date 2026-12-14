import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';

describe('Customer booking access controls', () => {
  const app = createApp();

  it('does not create bookings through the unauthenticated legacy endpoint', async () => {
    const response = await request(app)
      .post('/api/v1/customer/bookings')
      .send({
        customerName: 'Untrusted Customer',
        patientName: 'Untrusted Patient',
        state: 'Gujarat',
        city: 'Ahmedabad',
        pincode: '380015',
        addressSummary: 'Untrusted address',
        laboratoryName: 'Unverified laboratory',
        testsSummary: ['Unverified test'],
        appointmentDate: '2027-01-01',
        appointmentSlot: '07:00-08:00',
        totalPaise: 100,
      });

    expect(response.status).toBe(410);
    expect(response.body.error.code).toBe('LEGACY_BOOKING_FLOW_DISABLED');
  });

  it.each([
    '/api/v1/customer/bookings',
    '/api/v1/customer/bookings/PL-2027-1000',
    '/api/v1/customer/reports',
    '/api/v1/customer/reports/RPT-2027-1000',
    '/api/v1/customer/patients',
    '/api/v1/customer/addresses',
  ])('requires a customer session for %s', async (path) => {
    const response = await request(app).get(path);
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });
});
