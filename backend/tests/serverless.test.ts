import { afterAll, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import handler from '../api/index.js';

const api = request(handler);
it('handles production preflight without a database', async () => {
  await api
    .options('/api/v1/catalog/tests')
    .set('Origin', 'https://pathline.in')
    .set('Access-Control-Request-Method', 'GET')
    .expect('Access-Control-Allow-Origin', 'https://pathline.in')
    .expect(204);
});

describe.runIf(
  process.env.PATHLINE_TEST_MONGO === process.env.MONGO_URI &&
    /^mongodb:\/\/127\.0\.0\.1:\d+\/pathline_test_\d+(\?replicaSet=rs0)?$/.test(
      process.env.MONGO_URI ?? '',
    ) &&
    process.env.NODE_ENV === 'test',
)('serverless cold start', () => {
  afterAll(async () => {
    await mongoose.disconnect();
  });
  it('serves concurrent public requests and enforces session checks', async () => {
    const paths = [
      'health',
      'ready',
      'health/ready',
      'catalog/packages',
      'catalog/health-categories',
      'locations/cities',
      'catalog/packages/discovery?category=ALL&sort=recommended',
      'catalog/tests',
      'customer/reviews',
      'catalog/categories?type=LIFE_STAGE',
      'catalog/labs',
    ];
    await Promise.all(
      paths.map(async (path) => {
        const res = await api.get('/api/v1/' + path);
        expect(res.status, path).toBe(200);
        expect(res.body.success, path).toBe(true);
      }),
    );
    await api.get('/api/v1/auth/me').expect(401);
    await api.get('/api/v1/auth/me').set('Authorization', 'Bearer invalid').expect(401);
  }, 20000);
});
