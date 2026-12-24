import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { supportsListing } from '../../utils/listingCoverage.js';
import { BookingModel } from '../../models/Operations.js';
import { it, describe, expect, beforeAll, afterAll } from 'vitest';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../../app.js';
import { env } from '../../config/env.js';
import { UserModel } from '../../models/User.js';
import { LaboratoryModel } from '../../models/Partner.js';
import { StateModel, CityModel, ServiceAreaModel } from '../../models/Location.js';
import { validatePlatformSlabBoundaries } from './adminCatalogUpgrade.routes.js';
import { sanitizeCatalogHtml } from '../../utils/catalogHelpers.js';
import { randomUUID } from 'node:crypto';

it('checks inclusive slab boundaries and gaps', () => {
  const siblings = [
    { _id: 'a', name: 'Lower', minOrderPaise: 0, maxOrderPaise: 200000, isActive: true },
  ];
  const check = (minOrderPaise: number) =>
    validatePlatformSlabBoundaries({ minOrderPaise, isActive: true }, siblings);
  expect(check(200001)).toBeNull();
  expect(check(200000)).toMatch(/overlap/);
  expect(check(200002)).toMatch(/Gap/);
});
it('preserves formatting and strips unsafe markup', () => {
  const html = sanitizeCatalogHtml(
    '<h2>Title</h2><b>OK</b><a href="jav&#x61;script:alert(1)">link</a><img src=x onerror=alert(1)><script>alert(1)</script>',
  );
  expect(html).toContain('<h2>Title</h2><b>OK</b>');
  expect(html).not.toMatch(/script|alert|onerror|img/);
});
describe.runIf(process.env.PATHLINE_TEST_MONGO)('isolated catalogue API', () => {
  const api = request(createApp());
  const root = '/api/v1/admin/';
  let auth = '',
    read = '',
    cityId = '';
  beforeAll(async () => {
    const uri = process.env.PATHLINE_TEST_MONGO!;
    if (!/^mongodb:\/\/127\.0\.0\.1:\d+(?:\/pathline_test_\d+(?:\?replicaSet=rsTest)?)?$/.test(uri))
      throw Error('Local test server required');
    await mongoose.connect(uri, { dbName: 'pathline_test_' + randomUUID() });
    const state = 'Uttarakhand';
    await StateModel.create({ name: state, code: 'UK' });
    const city = await CityModel.create({
      name: 'Dehradun',
      slug: 'dehradun',
      state,
      landmarkName: 'Centre',
      landmarkIconKey: 'city',
    });
    cityId = String(city._id);
    async function login(permissions: string[]) {
      const user = await UserModel.create({
        fullName: 'Integration Admin',
        role: 'STATE_ADMIN',
        portalScope: 'admin',
        assignedStates: [state],
        permissions,
        status: 'ACTIVE',
      });
      return (
        'Bearer ' +
        jwt.sign(
          {
            userId: String(user._id),
            portalScope: 'admin',
            fullName: user.fullName,
            assignedStates: [state],
            permissions,
            role: user.role,
          },
          env.JWT_ACCESS_SECRET,
          { expiresIn: '5m' },
        )
      );
    }
    auth = await login(['*']);
    read = await login(['catalogue.read']);
  });
  afterAll(async () => {
    if (mongoose.connection.name?.startsWith('pathline_test_'))
      await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  const post = (path: string, body: object) =>
    api
      .post(root + path)
      .set('Authorization', auth)
      .send(body);
  const patch = (path: string, body: object) =>
    api
      .patch(root + path)
      .set('Authorization', auth)
      .send(body);
  const get = (path: string) =>
    api
      .get(root + path)
      .set('Authorization', auth)
      .expect(200);
  it('requires write and financial permissions', async () => {
    await api
      .post(root + 'catalogue/categories')
      .set('Authorization', read)
      .send({ name: 'Denied' })
      .expect(403);
    await api
      .get(root + 'pricing-config')
      .set('Authorization', read)
      .expect(403);
    await api
      .patch(root + 'pricing-config/rules/invalid')
      .set('Authorization', read)
      .send({ isActive: false })
      .expect(403);
  });
  it('stores pricing edits and validates ranges', async () => {
    const config = (await get('pricing-config')).body.data;
    expect(config.platformFeeSlabs).toHaveLength(5);
    const path = 'pricing-config/rules/';
    await patch(path + config.platformFeeSlabs[0]._id, { minOrderPaise: 200000 }).expect(400);
    await patch(path + config.homeCollectionSlabs[0]._id, { collectionChargePaise: 20100 }).expect(
      200,
    );
    await patch(path + config.paymentGatewayFees[0]._id, { percentageBps: 10001 }).expect(400);
    expect(
      (await get('pricing-config')).body.data.homeCollectionSlabs[0].collectionChargePaise,
    ).toBe(20100);
  });
  it('registers localities, assigns a franchise and publishes central listings', async () => {
    const pin = { cityId, pincode: '248001', locality: 'Centre' };
    const path = 'territories/pincode';
    await post(path, pin).expect(201);
    await post(path, { ...pin, locality: 'centre' }).expect(409);
    await post(path, { ...pin, locality: 'East' }).expect(201);
    expect((await get('territories')).body.data.areas[0].status).toBe('PENDING_COVERAGE');
    const lab = {
      name: 'Integration Branch',
      laboratoryCode: 'INT1',
      state: 'Uttarakhand',
      city: 'Dehradun',
      branchArea: 'Centre',
      primaryPincode: pin.pincode,
      address: 'Centre Road',
      laboratoryType: 'Franchise Diagnostic Centre',
      accreditationStatus: 'NOT_ACCREDITED',
    };
    const branch = (await post('laboratories', lab).expect(201)).body.data;
    await post('laboratories', lab).expect(409);
    await patch('laboratories/' + branch._id, {
      contactPersonName: 'Manager',
      zoneTerritory: 'Central',
      pincodes: [pin.pincode],
    }).expect(200);
    expect((await get('laboratories')).body.data[0].contactPersonName).toBe('Manager');
    await patch('laboratories/' + branch._id + '/status', { decision: 'SUSPENDED' }).expect(200);
    expect((await get('territories')).body.data.areas[0].status).toBe('PENDING_COVERAGE');
    await patch('laboratories/' + branch._id + '/status', { decision: 'APPROVED' }).expect(200);
    const area = (await get('territories')).body.data.areas[0];
    await patch(path + '/' + area._id, { zoneRegion: 'Central' }).expect(200);
    expect((await get('territories')).body.data.areas[0].zoneRegion).toBe('Central');
    const cats = 'catalogue/categories',
      tests = 'catalogue/tests',
      packages = 'catalogue/packages';
    const category = (
      await post(cats, {
        name: 'Integration Group',
        displayOrder: 8,
        description: 'Group description',
        isActive: true,
      }).expect(201)
    ).body.data;
    await patch(cats + '/' + category._id, { name: 'Updated Group' }).expect(200);
    await post('catalogue/parameters', { names: 'Measurement, measurement' }).expect(201);
    expect((await get('catalogue/parameters')).body.data).toHaveLength(1);
    const item = {
      name: 'Integration Profile',
      categorySlug: category.slug,
      diagnosticBrand: '  Example Diagnostics  ',
      code: 'INT01',
      parameterCount: 1,
      parameters: [{ name: 'Measurement' }],
      sampleType: 'Serum',
      reportTurnaroundHours: 4,
      pricePaise: 10000,
      mrpPaise: 12000,
      specialDiscountPercent: 10,
      aboutTest: '<b>Clinical</b><script>x</script>',
    };
    const test = (await post(tests, item).expect(201)).body.data;
    expect(test).toMatchObject({
      diagnosticBrand: 'Example Diagnostics',
      categoryId: category._id,
      catalogueState: lab.state,
    });
    await post(tests, { ...item, diagnosticBrand: '   ' }).expect(400);
    await post(tests, item).expect(409);
    const coverage = (await get('catalogue/coverage')).body.data;
    expect(coverage.states).toEqual([lab.state]);
    expect(coverage.labs.map((l: { _id: string }) => l._id)).toEqual([branch._id]);
    await StateModel.create({ name: 'Maharashtra', code: 'MH' });
    const other = await UserModel.create({
      fullName: 'Second Admin',
      role: 'STATE_ADMIN',
      portalScope: 'admin',
      assignedStates: ['MH'],
      permissions: ['*'],
      status: 'ACTIVE',
    });
    const token =
      'Bearer ' +
      jwt.sign(
        {
          userId: String(other._id),
          portalScope: 'admin',
          role: other.role,
          assignedStates: [lab.state],
        },
        env.JWT_ACCESS_SECRET,
        { expiresIn: '5m' },
      );
    const otherCoverage = await api
      .get(root + 'catalogue/coverage?state=' + lab.state)
      .set('Authorization', token)
      .expect(200);
    expect(otherCoverage.body.data).toMatchObject({ states: ['Maharashtra'], labs: [], areas: [] });
    await api
      .patch(root + tests + '/' + test._id)
      .set('Authorization', token)
      .send({ diagnosticBrand: 'Other' })
      .expect(403);
    await api
      .get(root + tests + '/' + test._id)
      .set('Authorization', token)
      .expect(403);

    const mh = {
      state: 'Maharashtra',
      city: 'Pune',
      district: 'Pune',
      pincodes: ['411001', '411002'],
      isActive: true,
      verificationStatus: 'APPROVED',
      businessModel: 'FRANCHISE',
    };
    await LaboratoryModel.collection.insertOne({ ...mh, name: 'Second State Branch' });
    await ServiceAreaModel.create([
      {
        state: mh.state,
        cityName: mh.city,
        pincode: '411001',
        locality: 'Centre',
        isServiceable: true,
      },
      {
        state: mh.state,
        cityName: mh.city,
        pincode: '411002',
        locality: 'Outer',
        isServiceable: false,
      },
    ]);
    const fresh = (
      await api
        .get(root + 'catalogue/coverage')
        .set('Authorization', token)
        .expect(200)
    ).body.data;
    expect(fresh.labs).toMatchObject([{ name: 'Second State Branch', pincodes: ['411001'] }]);
    expect(fresh.areas).toMatchObject([{ pincode: '411001', state: mh.state }]);
    expect((await get('catalogue/coverage')).body.data.labs).toHaveLength(1);
    await patch(tests + '/' + test._id, { pricePaise: 9000 }).expect(200);
    expect((await get(tests + '/' + test._id)).body.data).toMatchObject({
      pricePaise: 8100,
      aboutTest: '<b>Clinical</b>',
    });
    const bundle = {
      name: 'Integration Bundle',
      packageCode: 'INTPK',
      categorySlug: category.slug,
      diagnosticBrand: '  Example Diagnostics  ',
      pricePaise: 7000,
      mrpPaise: 10000,
      b2bCostPaise: 5000,
      includedTestIds: [test._id],
      publicationStatus: 'PUBLISHED',
      medicalReviewStatus: 'APPROVED',
    };
    await post(packages, { ...bundle, includedTestIds: [test._id, test._id] }).expect(400);
    const pkg = (await post(packages, bundle).expect(201)).body.data;
    const original = await BookingModel.create({
      bookingNumber: 'HISTORY1',
      customerName: 'Integration',
      customerPhoneMasked: '****',
      patientName: 'Test',
      state: lab.state,
      city: lab.city,
      pincode: pin.pincode,
      addressSummary: 'Centre',
      laboratoryName: lab.name,
      appointmentDate: '2025-01-01',
      appointmentSlot: '09:00',
      status: 'CONFIRMED',
      totalPaise: 7000,
      packageId: String(pkg._id),
      packageSnapshot: { name: pkg.name, unitPricePaise: 7000 },
    });
    await patch(packages + '/' + pkg._id, { pricePaise: 6600 }).expect(200);
    expect((await get(packages + '/' + pkg._id)).body.data).toMatchObject({
      pricePaise: 6600,
      b2bCostPaise: 5000,
    });
    expect(await BookingModel.findById(original._id).lean()).toMatchObject({
      totalPaise: 7000,
      packageSnapshot: { unitPricePaise: 7000 },
    });
    await patch(tests + '/' + test._id + '/recommended', { isRecommended: true }).expect(200);
    await patch(packages + '/' + pkg._id + '/recommended', { isRecommended: true }).expect(200);
    await patch(tests + '/' + test._id, { coveredPincodes: ['999999'] }).expect(400);
    const publicTest = await api.get('/api/v1/catalog/tests/' + test.slug).expect(200);
    expect(publicTest.body.data.pricePaise).toBe(8100);
    expect(publicTest.text).not.toContain('b2bCostPaise');
    expect(pkg).toMatchObject({ parameterCount: 1, testCount: 1 });
    expect((await get(cats)).body.data[0]).toMatchObject({
      testsCount: 1,
      packagesCount: 1,
      slug: category.slug,
      displayOrder: 8,
    });
    await post('laboratories', { ...lab, name: 'Second Branch', laboratoryCode: 'INT2' }).expect(
      201,
    );
    expect((await get(tests)).body.data[0]).toMatchObject({
      inheritedPinCount: 1,
      eligibleFranchiseCount: 2,
    });
    expect((await get('territories')).body.data.areas[0]).toMatchObject({
      catalogTestsCount: 1,
      catalogPackagesCount: 1,
    });
    const config = (await get('pricing-config')).body.data;
    const rule = 'pricing-config/rules/' + config.homeCollectionSlabs[0]._id;
    await patch(rule, { servicePincodes: [pin.pincode], collectionChargePaise: 12500 }).expect(200);
    await patch('pricing-config/rules/' + config.homeCollectionSlabs[1]._id, {
      servicePincodes: [pin.pincode],
    }).expect(409);
    const quote = await api
      .post('/api/v1/catalog/bookings/quote')
      .send({ testId: test._id, pincode: pin.pincode })
      .expect(200);
    expect(quote.body.data).toMatchObject({ collectionChargePaise: 12500, totalPaise: 20600 });
    await patch(rule, { servicePincodes: [] }).expect(200);
    const publicPkg = await api.get('/api/v1/catalog/packages/' + pkg.slug).expect(200);
    expect(publicPkg.text).not.toContain('b2bCostPaise');
    await api
      .get(root + packages + '/' + pkg._id)
      .set('Authorization', token)
      .expect(403);
    await patch(packages + '/' + pkg._id, { specialDiscountPercent: 101 }).expect(400);
    await patch(packages + '/' + pkg._id, {
      pricePaise: 99900,
      mrpPaise: 250000,
      specialDiscountPercent: 10,
      diagnosticBrand: '  Updated Brand ',
      coveredPincodes: [pin.pincode],
    }).expect(200);
    await patch(tests + '/' + test._id, { pricePaise: 8500 }).expect(200);
    expect((await get(packages + '/' + pkg._id)).body.data).toMatchObject({
      prePromoPricePaise: 99900,
      pricePaise: 89910,
      specialDiscountPercent: 10,
      diagnosticBrand: 'Updated Brand',
      coveredPincodes: [pin.pincode],
    });
    expect(
      (await api.get('/api/v1/catalog/packages/' + pkg.slug).expect(200)).body.data,
    ).toMatchObject({ pricePaise: 89910, diagnosticBrand: 'Updated Brand' });

    if (process.env.PATHLINE_BROWSER === '1') {
      const server = createApp().listen(0, '127.0.0.1');
      await once(server, 'listening');
      try {
        const address = server.address();
        if (!address || typeof address === 'string') throw Error('Expected local server');
        const child = spawn(
          process.execPath,
          ['scripts/check-catalogue.mjs', String(address.port), test._id, pkg._id],
          {
            cwd: '../customer',
            windowsHide: true,
            stdio: ['pipe', 'inherit', 'inherit'],
          },
        );
        child.stdin!.end(auth.slice(7));
        expect((await once(child, 'exit'))[0]).toBe(0);
      } finally {
        server.close();
      }
    }
    const library = (
      await post('catalogue/parameters', {
        names: 'Alpha, Beta, Gamma, Delta, Epsilon, Zeta, Eta',
      }).expect(201)
    ).body.data.created;
    const params = library.map((r: { name: string; _id: string }) => ({
      name: r.name,
      clinicalParameterId: r._id,
    }));
    await patch(tests + '/' + test._id, { parameters: params.slice(0, 5) }).expect(200);
    expect((await get(tests + '/' + test._id)).body.data).toMatchObject({ parameterCount: 5 });
    await patch(tests + '/' + test._id, { parameters: [params[0], params[0]] }).expect(400);
    const otherTest = (
      await post(tests, {
        ...item,
        name: 'Second profile',
        code: 'INT02',
        parameters: params.slice(3),
        pricePaise: 2000,
      }).expect(201)
    ).body.data;
    await patch(packages + '/' + pkg._id, { includedTestIds: [test._id, otherTest._id] }).expect(
      200,
    );
    expect((await get(packages + '/' + pkg._id)).body.data).toMatchObject({
      testCount: 2,
      parameterCount: 7,
      pricePaise: 89910,
      prePromoPricePaise: 99900,
      specialDiscountPercent: 10,
    });
    await patch(packages + '/' + pkg._id, { includedTestIds: [test._id] }).expect(200);
    expect((await get(packages + '/' + pkg._id)).body.data).toMatchObject({
      testCount: 1,
      parameterCount: 5,
      pricePaise: 89910,
    });
    await api
      .delete(root + tests + '/' + otherTest._id)
      .set('Authorization', auth)
      .expect(200);
    await api
      .delete(root + cats + '/' + category._id + '?mode=archive')
      .set('Authorization', auth)
      .expect(200);
    expect((await get(cats)).body.data[0].isActive).toBe(false);
    for (const endpoint of [
      packages + '/' + pkg._id,
      tests + '/' + test._id,
      path + '/' + area._id,
    ])
      await api
        .delete(root + endpoint)
        .set('Authorization', auth)
        .expect(200);
    expect((await get('territories')).body.data.areas[0].status).toBe('INACTIVE');
  });
});

it('requires one eligible branch and a common PIN across all active components', () => {
  const pkg = { includedTestIds: ['a', 'b'] };
  const lab = { _id: 'west', state: 'West', pincodes: ['100001', '100002'] };
  const tests = new Map([
    ['a', { coveredPincodes: ['100001'], performingLaboratoryIds: ['west'] }],
    ['b', { coveredPincodes: ['100001', '100002'], performingLaboratoryIds: ['west'] }],
  ]);
  expect(supportsListing(pkg, lab, '100001', tests)).toBe(true);
  expect(supportsListing(pkg, lab, '100002', tests)).toBe(false);
  tests.get('b')!.performingLaboratoryIds = ['east'];
  expect(supportsListing(pkg, lab, '100001', tests)).toBe(false);
  tests.delete('a');
  expect(supportsListing(pkg, lab, '100001', tests)).toBe(false);
});
