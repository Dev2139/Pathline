import {prepareFranchiseCoverage} from './helpers/franchiseCoverage.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { TestModel } from '../src/models/Catalogue.js';
import { configureTestMfa, currentTestMfaCode } from './helpers/mfa.js';

describe('Disease-wise diagnostic test discovery & dynamic parameters', () => {
  const app = createApp();
  let superAdminToken = '';
  let restoreMfa = async () => {};

  beforeAll(async () => {
    await mongoose.connect(env.MONGO_URI);
    await prepareFranchiseCoverage();
    restoreMfa = await configureTestMfa(['superadmin@pathlinehealth.in']);
    const loginRes = await request(app).post('/api/v1/auth/admin/login').send({
      email: 'superadmin@pathlinehealth.in',
      password: 'SuperAdmin#2026',
    });
    const mfaRes = await request(app).post('/api/v1/auth/admin/verify-mfa').send({
      mfaToken: loginRes.body.data.mfaToken,
      code: currentTestMfaCode(),
    });
    superAdminToken = mfaRes.body.data.accessToken as string;
  });

  afterAll(async () => {
    await restoreMfa();
    await mongoose.disconnect();
  });

  it('serves all 15 disease categories totaling 37 mapped tests in order', async () => {
    const res = await request(app).get('/api/v1/catalog/health-categories');
    expect(res.status).toBe(200);
    const categories = res.body.data as Array<{ slug: string; testCount: number; displayOrder: number }>;
    expect(categories).toHaveLength(15);
    expect(categories[0]?.slug).toBe('blood-disorders-anemia');
    expect(categories[14]?.slug).toBe('adrenal-hormonal-disorders');
    const totalMapped = categories.reduce((sum, c) => sum + c.testCount, 0);
    expect(totalMapped).toBe(37);
  });

  it('serves category page tests with dynamic parameters and quotes', async () => {
    const catRes = await request(app).get('/api/v1/catalog/health-categories/thyroid-disorders');
    expect(catRes.status).toBe(200);
    expect(catRes.body.data.category.name).toBe('Thyroid Disorders');
    expect(catRes.body.data.tests).toHaveLength(3);

    const detailRes = await request(app).get(
      '/api/v1/catalog/tests/franchise-cbc-complete-blood-count',
    );
    expect(detailRes.status).toBe(200);
    const detail = detailRes.body.data;
    expect(detail.calculatedParameterCount).toBe(detail.parameterGroups[0].parameterCount);
    expect(detail.faqs.length).toBeGreaterThanOrEqual(4);
    expect(detail.medicalReviewer).toBeUndefined();

    const quoteRes = await request(app)
      .post('/api/v1/catalog/bookings/quote')
      .send({ testId: detail._id, memberCount: 2, city: 'NoSuchUnserviceableCity' });
    expect(quoteRes.status).toBe(200);
    expect(quoteRes.body.data.available).toBe(false);
    expect(quoteRes.body.data.totalPaise).toBe(detail.pricePaise * 2);
  });

  it('supports search across disease categories and tests', async () => {
    const res = await request(app).get('/api/v1/catalog/search?q=thyroid');
    expect(res.status).toBe(200);
    expect(res.body.data.categories.some((c: { slug: string }) => c.slug === 'thyroid-disorders')).toBe(true);
    expect(res.body.data.tests.length).toBeGreaterThanOrEqual(3);
  });

  it('updates parameter count dynamically when Admin edits parameters', async () => {
    const target = await TestModel.findOne({ code: 'FR-T-011' }).lean();
    expect(target).toBeTruthy();
    const originalGroups = target!.parameterGroups;
    const originalParams = target!.parameters;

    try {
      const patchRes = await request(app)
        .patch(`/api/v1/admin/catalogue/tests/${String(target!._id)}`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          parameters: [
            { name: 'TSH (3rd Gen)', displayOrder: 1, isActive: true },
            { name: 'TSH Reflex Note', displayOrder: 2, isActive: true },
          ],
          parameterGroups: [
            {
              groupId: 'tsh-main',
              title: 'TSH Panel',
              sampleType: 'Serum',
              displayOrder: 1,
              isActive: true,
              parameters: [
                { name: 'TSH (3rd Gen)', displayOrder: 1, isActive: true },
                { name: 'TSH Reflex Note', displayOrder: 2, isActive: true },
              ],
            },
          ],
        });
      expect(patchRes.status).toBe(200);
      expect(patchRes.body.data.parameterCount).toBe(2);

      const verifyRes = await request(app).get(`/api/v1/catalog/tests/${target!.slug}`);
      expect(verifyRes.status).toBe(200);
      expect(verifyRes.body.data.calculatedParameterCount).toBe(2);
    } finally {
      await TestModel.updateOne(
        { _id: target!._id },
        {
          $set: {
            parameterGroups: originalGroups,
            parameters: originalParams,
            parameterCount: originalParams.filter((p) => p.isActive).length || 1,
          },
        },
      );
    }
  });
});
