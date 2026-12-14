import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { DiseaseCategoryTestMapModel, HealthPackageModel, TestModel } from '../src/models/Catalogue.js';
import { configureTestMfa, currentTestMfaCode } from './helpers/mfa.js';

describe('Dynamic Health Package Details, Synchronization & RBAC Governance', () => {
  const app = createApp();
  let opsAdminToken = '';
  let superAdminToken = '';
  let restoreMfa = async () => {};

  beforeAll(async () => {
    await mongoose.connect(env.MONGO_URI);
    restoreMfa = await configureTestMfa([
      'ops.admin@pathlinehealth.in',
      'superadmin@pathlinehealth.in',
    ]);

    const opsLogin = await request(app).post('/api/v1/auth/admin/login').send({
      email: 'ops.admin@pathlinehealth.in',
      password: 'OpsAdmin#2026',
      portal: 'admin',
    });
    const opsMfa = await request(app).post('/api/v1/auth/admin/verify-mfa').send({
      mfaToken: opsLogin.body.data.mfaToken,
      code: currentTestMfaCode(),
      portal: 'admin',
    });
    opsAdminToken = opsMfa.body.data.accessToken as string;

    const saLogin = await request(app).post('/api/v1/auth/admin/login').send({
      email: 'superadmin@pathlinehealth.in',
      password: 'SuperAdmin#2026',
    });
    const saMfa = await request(app).post('/api/v1/auth/admin/verify-mfa').send({
      mfaToken: saLogin.body.data.mfaToken,
      code: currentTestMfaCode(),
    });
    superAdminToken = saMfa.body.data.accessToken as string;
  });

  afterAll(async () => {
    await restoreMfa();
    await mongoose.disconnect();
  });

  it('serves dynamic package compositions, city prices, resolved FAQs, and hides disabled medicalReviewer', async () => {
    const res = await request(app).get(
      '/api/v1/catalog/packages/franchise-advance-health-package?city=Haldwani',
    );
    expect(res.status).toBe(200);
    const pkg = res.body.data;
    expect(pkg.name).toBe('Advance Health Package');
    expect(pkg.testCount).toBe(9);
    expect(pkg.parameterCount).toBeGreaterThan(20);
    expect(pkg.includedTests).toHaveLength(9);
    expect(pkg.cityPrices.some((c: { city: string }) => c.city === 'Haldwani')).toBe(true);
    expect(pkg.medicalReviewer).toBeUndefined();
    for (const faq of pkg.resolvedFaqs as Array<{ question: string; answer: string }>) {
      expect(faq.question).not.toMatch(/\{\{.*\}\}/);
      expect(faq.answer).not.toMatch(/\{\{.*\}\}/);
      expect(faq.answer).not.toContain('₹0');
    }
  });

  it('enforces RBAC, sanitization, draft privacy, and dynamic synchronization across Admin, Super Admin & Customer', async () => {
    const sampleTests = await TestModel.find({ code: { $in: ['FR-T-001', 'FR-T-011', 'FR-T-005'] } }).lean();
    expect(sampleTests.length).toBeGreaterThanOrEqual(2);
    const firstTestId = String(sampleTests[0]!._id);
    const secondTestId = String(sampleTests[1]!._id);
    const tempSlug = `e2e-sync-package-${Date.now()}`;
    let createdId = '';

    try {
      // 1. Operations Admin creates a DRAFT package with unsafe script in content block
      const createRes = await request(app)
        .post('/api/v1/admin/catalogue/packages')
        .set('Authorization', `Bearer ${opsAdminToken}`)
        .send({
          name: 'E2E Sync Test Package',
          slug: tempSlug,
          mrpPaise: 249900,
          pricePaise: 149900,
          includedTestIds: [firstTestId],
          publicationStatus: 'DRAFT',
          medicalReviewStatus: 'PENDING',
          medicalContentBlocks: [
            {
              blockId: 'about',
              sectionKey: 'about',
              heading: 'About E2E Package',
              contentType: 'PARAGRAPH',
              content: 'Safe description.<script>alert(1)</script>',
              displayOrder: 1,
              visibility: true,
              reviewStatus: 'PENDING_REVIEW',
              version: 1,
            },
          ],
          faqs: [
            {
              faqId: 'f1',
              question: 'Price of {{packageName}} in {{cityName}}?',
              answer: 'Current price is {{currentPrice}} covering {{parameterCount}} parameters.',
              displayOrder: 1,
              reviewStatus: 'PENDING_REVIEW',
              isActive: true,
            },
          ],
        });
      expect(createRes.status).toBe(201);
      createdId = createRes.body.data._id as string;
      expect(createRes.body.data.medicalContentBlocks[0].content).not.toContain('<script>');

      // 2. Draft package is strictly private on public endpoints
      const publicDraftRes = await request(app).get(`/api/v1/catalog/packages/${tempSlug}`);
      expect(publicDraftRes.status).toBe(404);

      // 3. Operations Admin lacks medical.review & catalogue.publish permissions
      const forbiddenReview = await request(app)
        .patch(`/api/v1/admin/catalogue/packages/${createdId}/medical-review`)
        .set('Authorization', `Bearer ${opsAdminToken}`)
        .send({ medicalReviewStatus: 'APPROVED' });
      expect(forbiddenReview.status).toBe(403);

      const forbiddenPublish = await request(app)
        .patch(`/api/v1/admin/catalogue/packages/${createdId}/publish`)
        .set('Authorization', `Bearer ${opsAdminToken}`)
        .send({ publicationStatus: 'PUBLISHED' });
      expect(forbiddenPublish.status).toBe(403);

      // 4. Super Admin approves medical review -> publishes
      const reviewRes = await request(app)
        .patch(`/api/v1/admin/catalogue/packages/${createdId}/medical-review`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ medicalReviewStatus: 'APPROVED', approveBlocksAndFaqs: true });
      expect(reviewRes.status).toBe(200);

      const publishRes = await request(app)
        .patch(`/api/v1/admin/catalogue/packages/${createdId}/publish`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ publicationStatus: 'PUBLISHED' });
      expect(publishRes.status).toBe(200);

      // 5. Public endpoint now serves it cleanly
      const publicLive = await request(app).get(`/api/v1/catalog/packages/${tempSlug}`);
      expect(publicLive.status).toBe(200);
      expect(publicLive.body.data.testCount).toBe(1);
      expect(publicLive.body.data.pricePaise).toBe(149900);

      // 6. Update price & add second test -> verify dynamic parameter count, price, and FAQ updates
      const updateRes = await request(app)
        .patch(`/api/v1/admin/catalogue/packages/${createdId}`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          pricePaise: 159900,
          includedTestIds: [firstTestId, secondTestId],
          locationOfferings: [
            {
              city: 'Haldwani',
              sellingPricePaise: 159900,
              availabilityStatus: 'UNAVAILABLE',
              isActive: true,
              homeCollectionAvailable: false,
              labVisitAvailable: false,
            },
          ],
        });
      expect(updateRes.status).toBe(200);

      const afterUpdate = await request(app).get(`/api/v1/catalog/packages/${tempSlug}`);
      expect(afterUpdate.status).toBe(200);
      expect(afterUpdate.body.data.testCount).toBe(2);
      expect(afterUpdate.body.data.parameterCount).toBeGreaterThan(
        publicLive.body.data.parameterCount,
      );
      expect(afterUpdate.body.data.pricePaise).toBe(159900);
      expect(afterUpdate.body.data.resolvedFaqs[0].answer).toContain('1,599');

      // 7. Unavailable location offering prevents booking quote
      const quoteUnavailable = await request(app)
        .post('/api/v1/catalog/bookings/quote')
        .send({ packageId: createdId, memberCount: 1, city: 'Haldwani' });
      expect(quoteUnavailable.status).toBe(200);
      expect(quoteUnavailable.body.data.available).toBe(false);
    } finally {
      if (createdId) {
        await HealthPackageModel.deleteOne({ _id: createdId });
      }
    }
  });

  it('allows laboratory partners to fetch categories/master tests, create structured tests & packages, and sync customer portal', async () => {
    const labLogin = await request(app).post('/api/v1/laboratory/auth/login').send({
      email: 'lab.demo@pathlinehealth.in',
      password: 'Lab#2026',
    });
    expect(labLogin.status).toBe(200);
    const labToken = labLogin.body.data.accessToken as string;

    const catRes = await request(app)
      .get('/api/v1/laboratory/catalogue')
      .set('Authorization', `Bearer ${labToken}`);
    expect(catRes.status).toBe(200);
    expect(catRes.body.data.diseaseCategories.length).toBeGreaterThanOrEqual(15);
    expect(catRes.body.data.masterTests.length).toBeGreaterThanOrEqual(37);

    const uniqueSuffix = Date.now().toString().slice(-5);
    let createdTestId = '';
    let createdPkgId = '';

    try {
      const testRes = await request(app)
        .post('/api/v1/laboratory/catalogue/tests')
        .set('Authorization', `Bearer ${labToken}`)
        .send({
          name: `Reticulocyte Count Panel ${uniqueSuffix}`,
          code: `KAV-RET-${uniqueSuffix}`,
          categorySlug: 'blood-disorders-anemia',
          sampleType: 'EDTA Whole Blood',
          fastingRequired: false,
          reportTurnaroundHours: 12,
          pricePaise: 45000,
          shortDescription: 'Evaluates bone marrow red cell production rate.',
          parameters: [
            { name: 'Reticulocyte Percentage', unit: '%', referenceRange: '0.5 - 2.5' },
            { name: 'Absolute Reticulocyte Count', unit: 'cells/mcL', referenceRange: '25000 - 75000' },
          ],
          faqs: [
            {
              question: 'Is fasting needed?',
              answer: 'No fasting is required for a Reticulocyte Count test.',
            },
          ],
        });
      expect(testRes.status).toBe(201);
      createdTestId = testRes.body.data._id as string;
      expect(testRes.body.data.parameterCount).toBe(2);

      const categoryFeed = await request(app).get('/api/v1/catalog/health-categories/blood-disorders-anemia');
      expect(categoryFeed.status).toBe(200);
      const foundInCategory = (categoryFeed.body.data.tests as Array<{ _id: string; name: string }>).some(
        (t) => t._id === createdTestId,
      );
      expect(foundInCategory).toBe(true);

      const cbcMaster = await TestModel.findOne({ code: 'FR-T-001' }).lean();
      expect(cbcMaster).toBeTruthy();

      const pkgRes = await request(app)
        .post('/api/v1/laboratory/catalogue/packages')
        .set('Authorization', `Bearer ${labToken}`)
        .send({
          name: `Kaveri Anemia & Marrow Profile ${uniqueSuffix}`,
          categorySlug: 'blood-disorders-anemia',
          includedTestIds: [createdTestId, String(cbcMaster!._id)],
          reportTurnaroundHours: 24,
          pricePaise: 75000,
          shortDescription: 'Combined CBC and Reticulocyte evaluation.',
          medicalContentBlocks: [
            {
              sectionKey: 'about',
              heading: 'About Package',
              contentType: 'PARAGRAPH',
              content: 'Comprehensive anemia screen.',
            },
          ],
        });
      expect(pkgRes.status).toBe(201);
      createdPkgId = pkgRes.body.data._id as string;
      expect(pkgRes.body.data.testCount).toBe(2);
      expect(pkgRes.body.data.parameterCount).toBeGreaterThanOrEqual(15);
    } finally {
      if (createdTestId) {
        await DiseaseCategoryTestMapModel.deleteMany({ testId: createdTestId });
        await request(app)
          .delete(`/api/v1/laboratory/catalogue/tests/${createdTestId}`)
          .set('Authorization', `Bearer ${labToken}`);
        await TestModel.deleteOne({ _id: createdTestId });
      }
      if (createdPkgId) {
        await HealthPackageModel.deleteOne({ _id: createdPkgId });
      }
    }
  });
});
