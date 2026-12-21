import 'dotenv/config';
import mongoose from 'mongoose';
import argon2 from 'argon2';
import { env } from '../config/env.js';
import { UserModel } from '../models/User.js';
import { RoleModel } from '../models/Role.js';
import { CityModel, ServiceAreaModel } from '../models/Location.js';
import { CollectionAgentModel, LaboratoryModel } from '../models/Partner.js';
import { HealthCategoryModel, HealthPackageModel, TestModel } from '../models/Catalogue.js';
import { BookingModel, MedicalReportModel, SampleModel } from '../models/Operations.js';
import { CouponModel, SettlementModel, SupportTicketModel, TransactionModel } from '../models/Finance.js';
import { FeatureFlagModel, PlatformSettingModel } from '../models/Governance.js';
import {
  CustomerReviewModel,
  CallbackRequestModel,
  EscalationModel,
  PhleboAreaRequestModel,
  PricingRuleModel,
  RewardLedgerModel,
  TroubleshootingArticleModel,
} from '../models/ControlTower.js';
import {
  CompensationRuleModel,
  EarningTransactionModel,
  PayoutModel,
} from '../models/Earnings.js';
import { CustomerAccountModel, CustomerAddressModel } from '../models/CustomerBooking.js';
import { ContactEnquiryModel } from '../models/Website.js';
import { NotificationModel } from '../models/Identity.js';
import { collectionPinVerifier, encryptCollectionPin } from '../utils/collectionPin.js';

export async function runSeed(): Promise<void> {
  if (env.NODE_ENV === 'production') {
    throw new Error('Seed script must not run in production');
  }

  await mongoose.connect(env.MONGO_URI);

  const superHash = await argon2.hash('SuperAdmin#2026');
  const adminHash = await argon2.hash('OpsAdmin#2026');

  const adminPerms = [
    'bookings.read',
    'bookings.manage',
    'bookings.assign',
    'customers.read',
    'laboratories.read',
    'laboratories.manage',
    'agents.read',
    'collection_partners.manage',
    'catalogue.read',
    'catalogue.manage',
    'samples.read',
    'samples.manage',
    'reports.metadata.read',
    'payments.read',
    'refunds.request',
    'analytics.read',
  ];

  await UserModel.findOneAndUpdate(
    { email: 'superadmin@pathlinehealth.in' },
    {
      email: 'superadmin@pathlinehealth.in',
      fullName: 'Vikramaditya Mehta (Super Admin)',
      passwordHash: superHash,
      role: 'SUPER_ADMIN',
      portalScope: 'super-admin',
      scopeType: 'GLOBAL',
      assignedStates: [],
      assignedCities: [],
      assignedPincodes: [],
      permissions: ['*'],
      assignedRegions: ['*'],
      mfaEnabled: true,
      status: 'ACTIVE',
    },
    { upsert: true },
  );

  await UserModel.findOneAndUpdate(
    { email: 'ops.admin@pathlinehealth.in' },
    {
      email: 'ops.admin@pathlinehealth.in',
      fullName: 'Ananya Kulkarni (Maharashtra & Gujarat Admin)',
      passwordHash: adminHash,
      role: 'REGIONAL_ADMIN',
      portalScope: 'admin',
      scopeType: 'REGIONAL',
      assignedStates: ['Maharashtra', 'Gujarat'],
      assignedCities: [],
      assignedPincodes: [],
      permissions: adminPerms,
      assignedRegions: ['Maharashtra', 'Gujarat'],
      mfaEnabled: true,
      status: 'ACTIVE',
    },
    { upsert: true },
  );

  await UserModel.findOneAndUpdate(
    { email: 'gujarat.admin@pathlinehealth.in' },
    {
      email: 'gujarat.admin@pathlinehealth.in',
      fullName: 'Karan Desai (Gujarat State Admin)',
      passwordHash: adminHash,
      role: 'REGIONAL_ADMIN',
      portalScope: 'admin',
      scopeType: 'REGIONAL',
      assignedStates: ['Gujarat'],
      assignedCities: [],
      assignedPincodes: [],
      permissions: adminPerms,
      assignedRegions: ['Gujarat'],
      mfaEnabled: true,
      status: 'ACTIVE',
    },
    { upsert: true },
  );

  await UserModel.findOneAndUpdate(
    { email: 'ahmedabad.admin@pathlinehealth.in' },
    {
      email: 'ahmedabad.admin@pathlinehealth.in',
      fullName: 'Priya Shah (Ahmedabad City Admin)',
      passwordHash: adminHash,
      role: 'REGIONAL_ADMIN',
      portalScope: 'admin',
      scopeType: 'REGIONAL',
      assignedStates: [],
      assignedCities: ['Ahmedabad'],
      assignedPincodes: [],
      permissions: adminPerms,
      assignedRegions: ['Ahmedabad'],
      mfaEnabled: true,
      status: 'ACTIVE',
    },
    { upsert: true },
  );

  const agentPass = await argon2.hash('Agent#2026');
  const agentUser = await UserModel.findOneAndUpdate(
    { email: 'phlebo.demo@pathlinehealth.in' },
    {
      email: 'phlebo.demo@pathlinehealth.in',
      phone: '9876500002',
      fullName: 'Prakash Patel (Demo)',
      passwordHash: agentPass,
      role: 'COLLECTION_AGENT',
      portalScope: 'agent',
      scopeType: 'REGIONAL',
      mfaEnabled: false,
      status: 'ACTIVE',
    },
    { upsert: true, new: true },
  );

  const labPass = await argon2.hash('Lab#2026');
  await UserModel.findOneAndUpdate(
    { email: 'lab.demo@pathlinehealth.in' },
    {
      email: 'lab.demo@pathlinehealth.in',
      fullName: 'Dr. Kavita Nair (Lab Signatory - Demo)',
      passwordHash: labPass,
      role: 'LAB_SIGNATORY',
      portalScope: 'laboratory',
      scopeType: 'REGIONAL',
      laboratoryName: 'Kaveri Pathology Lab (Demo)',
      mfaEnabled: false,
      status: 'ACTIVE',
    },
    { upsert: true },
  );

  const roles = [
    { code: 'SUPER_ADMIN', name: 'Super Admin', portal: 'super-admin', description: 'Full platform governance', permissions: ['*'], isSystem: true },
    { code: 'REGIONAL_ADMIN', name: 'Regional Admin', portal: 'admin', description: 'Jurisdiction-scoped regional operations', permissions: adminPerms, isSystem: true },
    { code: 'DISPATCH_MANAGER', name: 'Dispatch Manager', portal: 'admin', description: 'Agent assignment and sample logistics', permissions: ['bookings.read', 'bookings.assign', 'agents.read', 'samples.read', 'samples.manage'], isSystem: false },
    { code: 'FINANCE_MANAGER', name: 'Finance Manager', portal: 'super-admin', description: 'Settlements, payouts, refunds & taxes', permissions: ['payments.read', 'refunds.approve', 'settlements.manage', 'analytics.read'], isSystem: false },
  ];
  for (const r of roles) {
    await RoleModel.findOneAndUpdate({ code: r.code }, r, { upsert: true });
  }

  const cityDocs = [
    { name: 'Ahmedabad', slug: 'ahmedabad', state: 'Gujarat', aliases: ['amdavad'], landmarkName: 'Sidi Saiyyed Jali', landmarkIconKey: 'ahmedabad', isPopular: true, isActive: true, displayOrder: 1 },
    { name: 'Mumbai', slug: 'mumbai', state: 'Maharashtra', aliases: ['bombay'], landmarkName: 'Gateway of India', landmarkIconKey: 'mumbai', isPopular: true, isActive: true, displayOrder: 2 },
    { name: 'Delhi NCR', slug: 'delhi-ncr', state: 'Delhi', aliases: ['delhi', 'new delhi'], landmarkName: 'India Gate', landmarkIconKey: 'delhi', isPopular: true, isActive: true, displayOrder: 3 },
    { name: 'Bengaluru', slug: 'bengaluru', state: 'Karnataka', aliases: ['bangalore'], landmarkName: 'Vidhana Soudha', landmarkIconKey: 'bengaluru', isPopular: true, isActive: true, displayOrder: 4 },
    { name: 'Surat', slug: 'surat', state: 'Gujarat', aliases: [], landmarkName: 'Surat Castle', landmarkIconKey: 'surat', isPopular: true, isActive: true, displayOrder: 5 },
    { name: 'Vadodara', slug: 'vadodara', state: 'Gujarat', aliases: ['baroda'], landmarkName: 'Lakshmi Vilas Palace', landmarkIconKey: 'vadodara', isPopular: true, isActive: true, displayOrder: 6 },
  ];

  const amdCity = await CityModel.findOneAndUpdate({ slug: 'ahmedabad' }, cityDocs[0], { upsert: true, new: true });
  for (const c of cityDocs.slice(1)) {
    await CityModel.findOneAndUpdate({ slug: c.slug }, c, { upsert: true });
  }

  if (amdCity) {
    await ServiceAreaModel.findOneAndUpdate(
      { cityId: amdCity._id, pincode: '380015' },
      { cityId: amdCity._id, citySlug: 'ahmedabad', cityName: 'Ahmedabad', state: 'Gujarat', locality: 'Satellite', pincode: '380015', isActive: true, homeCollectionAvailable: true },
      { upsert: true },
    );
    await ServiceAreaModel.findOneAndUpdate(
      { cityId: amdCity._id, pincode: '380009' },
      { cityId: amdCity._id, citySlug: 'ahmedabad', cityName: 'Ahmedabad', state: 'Gujarat', locality: 'Navrangpura', pincode: '380009', isActive: true, homeCollectionAvailable: true },
      { upsert: true },
    );
  }

  const labs = [
    { name: 'Arogya Central Diagnostics (Demo)', slug: 'arogya-central-diagnostics', state: 'Maharashtra', city: 'Mumbai', branchArea: 'Bandra West', pincodes: ['400050', '400001'], accreditations: ['NABL (Demo)'], verificationStatus: 'APPROVED', isActive: true, rating: 4.8, reviewCount: 412, reportTurnaroundHours: 12, commissionBps: 1500 },
    { name: 'Kaveri Pathology Lab (Demo)', slug: 'kaveri-pathology-lab', state: 'Gujarat', city: 'Ahmedabad', branchArea: 'Satellite', pincodes: ['380015', '380009'], accreditations: ['NABL (Demo)'], verificationStatus: 'APPROVED', isActive: true, rating: 4.7, reviewCount: 289, reportTurnaroundHours: 14, commissionBps: 1400 },
    { name: 'Sabarmati Reference Lab (Demo)', slug: 'sabarmati-reference-lab', state: 'Gujarat', city: 'Ahmedabad', branchArea: 'Navrangpura', pincodes: ['380009', '380054'], accreditations: ['ISO 15189 (Demo)'], verificationStatus: 'PENDING', isActive: false, rating: null, reviewCount: 0, reportTurnaroundHours: 18, commissionBps: 1500 },
    { name: 'Tapi Diagnostic Centre (Demo)', slug: 'tapi-diagnostic-centre', state: 'Gujarat', city: 'Surat', branchArea: 'Adajan', pincodes: ['395009'], accreditations: ['NABL (Demo)'], verificationStatus: 'APPROVED', isActive: true, rating: 4.6, reviewCount: 155, reportTurnaroundHours: 16, commissionBps: 1500 },
  ];
  for (const l of labs) {
    await LaboratoryModel.findOneAndUpdate({ slug: l.slug }, l, { upsert: true });
  }
  const kaveriLab = await LaboratoryModel.findOne({ slug: 'kaveri-pathology-lab' }).lean();
  const arogyaLab = await LaboratoryModel.findOne({ slug: 'arogya-central-diagnostics' }).lean();

  const agents = [
    { fullName: 'Rohan Deshmukh (Demo)', phone: '9876500001', agentType: 'PHLEBOTOMIST', qualification: 'DMLT Certified Phlebotomist', state: 'Maharashtra', city: 'Mumbai', zone: 'Bandra-Khar', pincodes: ['400050', '400001'], approvalStatus: 'APPROVED', availability: 'ONLINE', kycVerified: true, activeAssignments: 1, completedCollections: 142 },
    {
      userId: agentUser._id,
      fullName: 'Prakash Patel (Demo)',
      phone: '9876500002',
      employeeCode: 'TECH-0032',
      agentType: 'PHLEBOTOMIST',
      qualification: 'B.Sc MLT Phlebotomist',
      state: 'Gujarat',
      city: 'Ahmedabad',
      zone: 'Satellite-Vastrapur',
      pincodes: ['380015', '380009'],
      authorizedLaboratoryIds: kaveriLab ? [kaveriLab._id] : [],
      approvalStatus: 'APPROVED',
      availability: 'ONLINE',
      kycVerified: true,
      experienceYears: 4,
      languagesKnown: ['English', 'Hindi', 'Gujarati'],
      residentialAddress: '12 Satellite Road, Jodhpur Cross Road, Ahmedabad',
      vehicleType: 'Two-Wheeler',
      vehicleNumber: 'GJ01KL4082',
      payoutAccount: {
        mode: 'UPI',
        upiId: 'prakash.patel@okhdfc',
        bankName: 'HDFC Bank',
        accountHolderName: 'Prakash Patel',
        accountNumberMasked: '•••• 4821',
        ifscCode: 'HDFC0000123',
      },
      lastLocation: {
        lat: 23.0258,
        lng: 72.5174,
        accuracyMeters: 15,
        updatedAt: new Date(),
      },
      dispatchLocation: {
        type: 'Point',
        coordinates: [72.5174, 23.0258],
        updatedAt: new Date(),
      },
      activeAssignments: 2,
      completedCollections: 96,
    },
    { fullName: 'Suresh Parmar (Demo)', phone: '9876500003', agentType: 'COURIER', qualification: 'Specimen Logistics Courier', state: 'Gujarat', city: 'Ahmedabad', zone: 'Central Transit', pincodes: ['380009'], approvalStatus: 'APPROVED', availability: 'BUSY', activeAssignments: 2, completedCollections: 210 },
    { fullName: 'Neha Joshi (Demo)', phone: '9876500004', agentType: 'PHLEBOTOMIST', qualification: 'DMLT Certified Phlebotomist', state: 'Karnataka', city: 'Bengaluru', zone: 'Koramangala', pincodes: ['560034'], approvalStatus: 'PENDING', availability: 'OFFLINE', activeAssignments: 0, completedCollections: 0 },
  ];
  for (const a of agents) {
    await CollectionAgentModel.findOneAndUpdate({ phone: a.phone }, a, { upsert: true });
  }
  const prakashAgent = await CollectionAgentModel.findOne({ phone: '9876500002' }).lean();
  if (prakashAgent) {
    await UserModel.findByIdAndUpdate(agentUser._id, {
      $set: { collectionAgentId: prakashAgent._id },
    });
  }

  const categories = [
    // Health Concerns
    { name: 'Diabetes', slug: 'diabetes', categoryType: 'HEALTH_CONCERN', illustrationKey: 'diabetes', featuredTestName: 'HbA1c', description: 'Blood glucose & glycemic monitoring', displayOrder: 1, isActive: true },
    { name: 'Thyroid Disorders', slug: 'thyroid', categoryType: 'HEALTH_CONCERN', illustrationKey: 'thyroid', featuredTestName: 'Thyroid Profile', description: 'T3, T4 & TSH hormone evaluation', displayOrder: 2, isActive: true },
    { name: 'Vitamin Deficiency', slug: 'vitamin-deficiency', categoryType: 'HEALTH_CONCERN', illustrationKey: 'vitamins', featuredTestName: 'Vitamin D & B12', description: 'Nutritional & bone health markers', displayOrder: 3, isActive: true },
    { name: 'Fever & Infection', slug: 'fever-infection', categoryType: 'HEALTH_CONCERN', illustrationKey: 'fever', featuredTestName: 'Complete Blood Count', description: 'Infection & hematology screening', displayOrder: 4, isActive: true },
    { name: 'Allergy', slug: 'allergy', categoryType: 'HEALTH_CONCERN', illustrationKey: 'allergy', featuredTestName: 'Total IgE', description: 'Respiratory & food allergy panels', displayOrder: 5, isActive: true },
    // Organs & Body Systems
    { name: 'Heart', slug: 'heart-health', categoryType: 'ORGAN', illustrationKey: 'heart', featuredTestName: 'Lipid Profile', description: 'Explore diagnostic tests used to assess heart health and function.', displayOrder: 6, isActive: true },
    { name: 'Liver', slug: 'liver-health', categoryType: 'ORGAN', illustrationKey: 'liver', featuredTestName: 'Liver Function Test', description: 'Assess hepatic enzymes, bilirubin and protein balance.', displayOrder: 7, isActive: true },
    { name: 'Kidney', slug: 'kidney-health', categoryType: 'ORGAN', illustrationKey: 'kidney', featuredTestName: 'Kidney Function Test', description: 'Evaluate renal filtration, creatinine and electrolytes.', displayOrder: 8, isActive: true },
    { name: 'Thyroid Gland', slug: 'thyroid-organ', categoryType: 'ORGAN', illustrationKey: 'thyroid-organ', featuredTestName: 'TSH Ultrasensitive', description: 'Endocrine & metabolic hormone regulation.', displayOrder: 9, isActive: true },
    // Life Stages
    { name: 'Active Adults', slug: 'full-body-checkup', categoryType: 'LIFE_STAGE', illustrationKey: 'adults', ageRangeLabel: '18 – 40 Yrs', description: 'Preventive baseline checkups for busy lifestyles.', displayOrder: 10, isActive: true },
    { name: "Women's Health", slug: 'womens-health', categoryType: 'LIFE_STAGE', illustrationKey: 'women', ageRangeLabel: 'All Ages', description: 'Hormonal, iron, thyroid & preventive wellness.', displayOrder: 11, isActive: true },
    { name: "Men's Health", slug: 'mens-health', categoryType: 'LIFE_STAGE', illustrationKey: 'men', ageRangeLabel: 'All Ages', description: 'Cardiac, metabolic & routine health panels.', displayOrder: 12, isActive: true },
    { name: 'Senior Citizens', slug: 'senior-citizens', categoryType: 'LIFE_STAGE', illustrationKey: 'seniors', ageRangeLabel: '60+ Yrs', description: 'Comprehensive geriatric & organ function screening.', displayOrder: 13, isActive: true },
  ];
  for (const c of categories) {
    await HealthCategoryModel.findOneAndUpdate({ slug: c.slug }, c, { upsert: true });
  }

  const tests = [
    { code: 'CBC-01', name: 'Complete Blood Count (CBC)', slug: 'complete-blood-count-cbc', categorySlug: 'full-body-checkup', sampleType: 'EDTA Whole Blood', parameterCount: 24, fastingRequired: false, reportTurnaroundHours: 8, mrpPaise: 45000, pricePaise: 29900, collectionChargesPaise: 5000, homeCollectionAvailable: true, contentReviewStatus: 'REVIEWED', laboratoryId: arogyaLab?._id, laboratoryName: 'Arogya Central Diagnostics (Demo)' },
    { code: 'HBA1C-01', name: 'HbA1c (Glycated Hemoglobin)', slug: 'hba1c-glycated-hemoglobin', categorySlug: 'diabetes', sampleType: 'EDTA Whole Blood', parameterCount: 2, fastingRequired: false, reportTurnaroundHours: 12, mrpPaise: 65000, pricePaise: 44900, collectionChargesPaise: 5000, homeCollectionAvailable: true, contentReviewStatus: 'REVIEWED', laboratoryId: kaveriLab?._id, laboratoryName: 'Kaveri Pathology Lab (Demo)' },
    { code: 'LIPID-01', name: 'Lipid Profile', slug: 'lipid-profile', categorySlug: 'heart-health', sampleType: 'Serum', parameterCount: 8, fastingRequired: true, reportTurnaroundHours: 12, mrpPaise: 90000, pricePaise: 54900, collectionChargesPaise: 5000, homeCollectionAvailable: true, contentReviewStatus: 'REVIEWED', laboratoryId: kaveriLab?._id, laboratoryName: 'Kaveri Pathology Lab (Demo)' },
  ];
  for (const t of tests) {
    await TestModel.findOneAndUpdate({ code: t.code }, t, { upsert: true });
  }

  const packages = [
    {
      name: 'Comprehensive Full Body Checkup',
      slug: 'comprehensive-full-body-checkup',
      categorySlug: 'full-body-checkup',
      parameterCount: 72,
      includedTestNames: ['CBC', 'Lipid Profile', 'LFT', 'KFT', 'Thyroid', 'HbA1c'],
      laboratoryName: 'Kaveri Pathology Lab (Demo)',
      mrpPaise: 399900,
      pricePaise: 179900,
      collectionChargesPaise: 5000,
      homeCollection: true,
      fastingRequired: true,
      fastingHours: 10,
      publicationStatus: 'APPROVED',
      isActive: true,
    },
    {
      name: 'Diabetes & Heart Care Panel',
      slug: 'diabetes-heart-care-panel',
      categorySlug: 'diabetes',
      parameterCount: 38,
      includedTestNames: ['HbA1c', 'Fasting Glucose', 'Lipid Profile', 'KFT'],
      laboratoryName: 'Kaveri Pathology Lab (Demo)',
      mrpPaise: 249900,
      pricePaise: 119900,
      collectionChargesPaise: 5000,
      homeCollection: true,
      fastingRequired: true,
      fastingHours: 10,
      publicationStatus: 'APPROVED',
      isActive: true,
    },
    {
      name: "Women's Wellness Advance Package",
      slug: 'womens-wellness-advance',
      categorySlug: 'womens-health',
      parameterCount: 54,
      includedTestNames: ['CBC', 'Thyroid Profile', 'Vitamin D', 'Vitamin B12', 'Ferritin'],
      laboratoryName: 'Kaveri Pathology Lab (Demo)',
      mrpPaise: 349900,
      pricePaise: 159900,
      collectionChargesPaise: 0,
      homeCollection: true,
      fastingRequired: false,
      publicationStatus: 'APPROVED',
      isActive: true,
    },
    {
      name: 'Senior Citizen Vital Care',
      slug: 'senior-citizen-vital-care',
      categorySlug: 'senior-citizens',
      parameterCount: 84,
      includedTestNames: ['CBC', 'LFT', 'KFT', 'Lipid Profile', 'HbA1c', 'Thyroid', 'Vitamin D'],
      laboratoryName: 'Tapi Diagnostic Centre (Demo)',
      mrpPaise: 499900,
      pricePaise: 219900,
      collectionChargesPaise: 0,
      homeCollection: true,
      fastingRequired: false,
      publicationStatus: 'APPROVED',
      isActive: true,
    },
  ];
  for (const pkg of packages) {
    await HealthPackageModel.findOneAndUpdate({ slug: pkg.slug }, pkg, { upsert: true });
  }

  const twentyFiveMinsAgo = new Date(Date.now() - 25 * 60_000);

  const bk1 = await BookingModel.findOneAndUpdate(
    { bookingNumber: 'PL-2026-1042' },
    {
      bookingNumber: 'PL-2026-1042',
      customerName: 'Aarav Sharma (Demo)',
      customerPhoneMasked: '+91-98****3210',
      patientName: 'Aarav Sharma (Demo)',
      state: 'Maharashtra',
      city: 'Mumbai',
      pincode: '400050',
      addressSummary: 'Bandra West, Mumbai',
      laboratoryName: 'Arogya Central Diagnostics (Demo)',
      assignedAgentName: 'Rohan Deshmukh (Demo)',
      testsSummary: ['Complete Blood Count (CBC)', 'HbA1c'],
      appointmentDate: '2026-12-10',
      appointmentSlot: '7:00 AM – 8:00 AM',
      dispatchEligibleAt: twentyFiveMinsAgo,
      status: 'AGENT_EN_ROUTE',
      paymentStatus: 'PAID',
      totalPaise: 74800,
    },
    { upsert: true, new: true },
  );

  await BookingModel.findOneAndUpdate(
    { bookingNumber: 'PL-2026-1043' },
    {
      bookingNumber: 'PL-2026-1043',
      customerName: 'Diya Patel (Demo)',
      customerPhoneMasked: '+91-97****1120',
      patientName: 'Diya Patel (Demo)',
      state: 'Gujarat',
      city: 'Ahmedabad',
      pincode: '380015',
      addressSummary: 'Satellite, Ahmedabad',
      laboratoryName: 'Kaveri Pathology Lab (Demo)',
      testsSummary: ['Lipid Profile'],
      appointmentDate: '2026-12-10',
      appointmentSlot: '8:00 AM – 9:00 AM',
      dispatchEligibleAt: twentyFiveMinsAgo,
      status: 'AGENT_ASSIGNMENT_PENDING',
      paymentStatus: 'PAID',
      totalPaise: 54900,
    },
    { upsert: true },
  );

  await BookingModel.findOneAndUpdate(
    { bookingNumber: 'PL-2026-1044' },
    {
      bookingNumber: 'PL-2026-1044',
      customerName: 'Nikhil Mehta (Demo)',
      customerPhoneMasked: '+91-96****4411',
      patientName: 'Nikhil Mehta (Demo)',
      state: 'Gujarat',
      city: 'Surat',
      pincode: '395009',
      addressSummary: 'Adajan, Surat',
      laboratoryName: 'Tapi Diagnostic Centre (Demo)',
      testsSummary: ['Complete Blood Count (CBC)'],
      appointmentDate: '2026-12-10',
      appointmentSlot: '9:00 AM – 10:00 AM',
      dispatchEligibleAt: twentyFiveMinsAgo,
      status: 'AGENT_ASSIGNMENT_PENDING',
      paymentStatus: 'PAID',
      totalPaise: 29900,
    },
    { upsert: true },
  );

  if (bk1) {
    await SampleModel.findOneAndUpdate(
      { sampleCode: 'SMP-2026-8801' },
      {
        sampleCode: 'SMP-2026-8801',
        bookingId: bk1._id,
        bookingNumber: bk1.bookingNumber,
        sampleType: 'EDTA Whole Blood (2 ml)',
        laboratoryName: bk1.laboratoryName,
        currentCustodyHolder: 'Rohan Deshmukh (Demo)',
        status: 'COLLECTED',
        custodyEvents: [
          { eventType: 'LABEL_GENERATED', actorName: 'System', actorRole: 'SYSTEM', timestamp: new Date() },
          { eventType: 'COLLECTED', actorName: 'Rohan Deshmukh (Demo)', actorRole: 'COLLECTION_AGENT', timestamp: new Date() },
        ],
      },
      { upsert: true },
    );
  }

  await MedicalReportModel.findOneAndUpdate(
    { reportNumber: 'REP-2026-501' },
    {
      reportNumber: 'REP-2026-501',
      bookingNumber: 'PL-2026-1042',
      laboratoryName: 'Arogya Central Diagnostics (Demo)',
      testName: 'Complete Blood Count (CBC)',
      patientReference: 'PAT-DEMO-001',
      status: 'AWAITING_CLINICAL_REVIEW',
      version: 1,
      storageKey: 'private/reports/demo/rep-2026-501.pdf',
    },
    { upsert: true },
  );

  await TransactionModel.findOneAndUpdate(
    { transactionRef: 'TXN-RZP-9001' },
    {
      transactionRef: 'TXN-RZP-9001',
      bookingNumber: 'PL-2026-1042',
      customerName: 'Aarav Sharma (Demo)',
      gateway: 'Razorpay (Sandbox)',
      method: 'UPI',
      amountPaise: 74800,
      commissionPaise: 11220,
      status: 'SUCCESS',
      reconciled: true,
    },
    { upsert: true },
  );

  await SettlementModel.findOneAndUpdate(
    { settlementRef: 'STL-2026-W49-01' },
    {
      settlementRef: 'STL-2026-W49-01',
      laboratoryName: 'Arogya Central Diagnostics (Demo)',
      periodLabel: 'Dec 01 – Dec 07, 2026',
      grossPaise: 4250000,
      commissionPaise: 637500,
      netPayablePaise: 3612500,
      status: 'PENDING',
    },
    { upsert: true },
  );

  await CouponModel.findOneAndUpdate(
    { code: 'FIRSTCARE15' },
    { code: 'FIRSTCARE15', discountType: 'PERCENT', value: 15, minOrderPaise: 99900, isActive: true, usageCount: 42 },
    { upsert: true },
  );

  await SupportTicketModel.findOneAndUpdate(
    { ticketNumber: 'SUP-2026-312' },
    {
      ticketNumber: 'SUP-2026-312',
      customerName: 'Diya Patel (Demo)',
      bookingNumber: 'PL-2026-1043',
      category: 'Collection',
      priority: 'HIGH',
      status: 'OPEN',
      subject: 'Requesting early morning slot confirmation',
    },
    { upsert: true },
  );

  await PricingRuleModel.findOneAndUpdate(
    { name: 'Standard Metro Diagnostic Slab (Demo)' },
    {
      name: 'Standard Metro Diagnostic Slab (Demo)',
      scope: 'GLOBAL',
      regionValue: 'All India',
      markupPaise: 15000,
      commissionBps: 1500,
      collectionChargePaise: 9900,
      phleboPayoutPaise: 8000,
      isActive: true,
    },
    { upsert: true },
  );

  await PricingRuleModel.findOneAndUpdate(
    { name: 'Category A Prime PIN Collection Slab' },
    {
      name: 'Category A Prime PIN Collection Slab',
      scope: 'STATE',
      regionValue: 'Gujarat',
      markupPaise: 25000,
      commissionBps: 1800,
      collectionChargePaise: 20000,
      phleboPayoutPaise: 15000,
      isActive: true,
    },
    { upsert: true },
  );

  await PhleboAreaRequestModel.findOneAndUpdate(
    { requestCode: 'PAR-2026-011' },
    {
      requestCode: 'PAR-2026-011',
      phlebotomistName: 'Prakash Patel (Demo)',
      state: 'Gujarat',
      city: 'Ahmedabad',
      currentArea: 'Satellite (380015)',
      requestedArea: 'Bopal & South Bopal',
      requestedPincodes: ['380058'],
      reason: 'Expanding morning slot coverage in West Ahmedabad.',
      status: 'PENDING',
    },
    { upsert: true },
  );

  await EscalationModel.findOneAndUpdate(
    { escalationCode: 'ESC-2026-004' },
    {
      escalationCode: 'ESC-2026-004',
      bookingNumber: 'PL-2026-1044',
      state: 'Gujarat',
      city: 'Surat',
      category: 'No Available Phlebotomists',
      priority: 'HIGH',
      description: 'Morning 9 AM slot in Adajan (395009) requires backup phlebotomist assignment.',
      raisedBy: 'gujarat.admin@pathlinehealth.in',
      status: 'OPEN',
    },
    { upsert: true },
  );

  await TroubleshootingArticleModel.findOneAndUpdate(
    { title: 'Difficult Venipuncture' },
    {
      title: 'Difficult Venipuncture',
      category: 'Phlebotomy Technique',
      summary: 'Use warm compress for 3-5 mins to dilate veins. Always use appropriate gauge butterfly needles for geriatric patients.',
      steps: [
        'Inspect antecubital fossa of both arms carefully before tourniquet placement.',
        'Apply tourniquet 3-4 inches above puncture site for no longer than 60 seconds.',
      ],
      season: 'ALL',
      iconKey: 'shield',
      displayOrder: 1,
      published: true,
    },
    { upsert: true },
  );

  await TroubleshootingArticleModel.findOneAndUpdate(
    { title: 'Summer Cold Chain Protocol (2°C - 8°C)' },
    {
      title: 'Summer Cold Chain Protocol (2°C - 8°C)',
      category: 'Cold Chain Management',
      summary: 'Use pre-conditioned gel ice packs in the insulated carrier bag and keep transport under 90 minutes.',
      steps: [
        'Place tubes in protective biohazard sleeve separated from direct ice contact.',
        'Log drop-off temperature inside the Lab Handover CoC form.',
      ],
      season: 'SUMMER',
      iconKey: 'sun',
      displayOrder: 2,
      published: true,
    },
    { upsert: true },
  );

  await TroubleshootingArticleModel.findOneAndUpdate(
    { title: 'Handling Unaccepted Booking SLA Breaches' },
    {
      title: 'Handling Unaccepted Booking SLA Breaches',
      category: 'Booking assignment issues',
      summary: 'Steps for Regional Admins when a booking exceeds the 10-minute acceptance SLA.',
      steps: [
        'Open the SLA Breach panel at the top of the Control Tower.',
        'Click Assign to inspect phlebotomists matching the target PIN code.',
        'If no phlebotomist is available, escalate to Super Admin or coordinate rescheduling.',
      ],
      season: 'ALL',
      iconKey: 'clock',
      displayOrder: 3,
      published: true,
    },
    { upsert: true },
  );

  // Seed active Collection Agent ERP workflow data (today offers, doorstep queue, wallet, awards)
  await CompensationRuleModel.findOneAndUpdate(
    { name: 'Standard Phlebotomy Payout Rule (Demo)' },
    {
      name: 'Standard Phlebotomy Payout Rule (Demo)',
      baseFeePaise: 15000,
      perKmPaise: 1000,
      minDistanceKm: 2,
      cancellationCompensationPaise: 5000,
      tierPolicies: {
        goldTarget180d: 100,
        goldReward: '₹30 Lakhs Term Insurance + UPTO ₹1,000 Recharge + Silver Coins + ₹100 Bonus/order',
        silverTarget90d: 125,
        silverReward: '₹10 Lakhs Insurance Cover + UPTO ₹1,000 Recharge + Silver Coins + ₹200/order',
        leadTarget: 10,
        leadReward: '25% / ₹500 Instant Cashback directly to Wallet per Lead Delivered',
      },
      effectiveFrom: new Date('2026-01-01T00:00:00Z'),
      isActive: true,
    },
    { upsert: true },
  );

  const demoCust = await CustomerAccountModel.findOneAndUpdate(
    { phone: '9898011223' },
    {
      phone: '9898011223',
      fullName: 'Mohit Rathore',
      email: 'mohit.rathore.demo@pathlinehealth.in',
      gender: 'Male',
      isDemoAccount: true,
      status: 'ACTIVE',
      payAtHomeAuthorized: true,
      collectionPinCiphertext: encryptCollectionPin('4242'),
      collectionPinVerifier: collectionPinVerifier('4242'),
      collectionPinUpdatedAt: new Date(),
    },
    { upsert: true, new: true },
  );

  if (demoCust) {
    await CustomerAddressModel.findOneAndUpdate(
      { customerId: demoCust._id, label: 'Home' },
      {
        customerId: demoCust._id,
        label: 'Home',
        houseNumber: '402',
        buildingName: 'Titanium City Center',
        street: '100 Feet Anand Nagar Road',
        area: 'Satellite',
        pincode: '380015',
        city: 'Ahmedabad',
        state: 'Gujarat',
        isDefault: true,
        serviceable: true,
        isActive: true,
      },
      { upsert: true },
    );
  }

  await CallbackRequestModel.findOneAndUpdate(
    { requestCode: 'REQ-2026-RX1' },
    {
      requestCode: 'REQ-2026-RX1',
      source: 'WEBSITE_HOME_COLLECTION',
      fullName: 'Nidhi Patel (Demo)',
      phone: '9825012345',
      testOrPackage: 'Comprehensive Thyroid & CBC Panel',
      preferredTime: '08:00 AM',
      state: 'Gujarat',
      city: 'Ahmedabad',
      pincode: '380015',
      consentToContact: true,
      status: 'PENDING',
    },
    { upsert: true },
  );

  await ContactEnquiryModel.findOneAndUpdate(
    { referenceNumber: 'ENQ-2026-101' },
    {
      referenceNumber: 'ENQ-2026-101',
      fullName: 'Mohit Rathore',
      email: 'mohit.rathore.demo@pathlinehealth.in',
      mobile: '9898011223',
      city: 'Ahmedabad',
      enquiryType: 'Diagnostic Booking',
      subject: 'Home collection morning slot confirmation',
      message: 'Please confirm if fasting glucose sample requires 10 hours fasting.',
      status: 'NEW',
    },
    { upsert: true },
  );

  await SupportTicketModel.findOneAndUpdate(
    { ticketNumber: 'SUP-AG-2026-101' },
    {
      ticketNumber: 'SUP-AG-2026-101',
      customerName: 'Prakash Patel (Demo)',
      requesterRole: 'COLLECTION_AGENT',
      requesterName: 'Prakash Patel (Demo)',
      category: 'Dispatch Support',
      priority: 'MEDIUM',
      status: 'OPEN',
      subject: 'Requesting thermal gel pouch replacement for Satellite zone',
      description: 'Backup 2-8C gel pack needed before morning shift.',
    },
    { upsert: true },
  );

  const istNow = new Date(Date.now() + 5.5 * 3600 * 1000);
  const todayIst = istNow.toISOString().slice(0, 10);
  const yesterdayIst = new Date(istNow.getTime() - 86400000).toISOString().slice(0, 10);
  const twoDaysAgoIst = new Date(istNow.getTime() - 2 * 86400000).toISOString().slice(0, 10);
  const fifteenMinsFromNow = new Date(Date.now() + 15 * 60_000);

  if (prakashAgent && kaveriLab && demoCust) {
    // 1. Live Dispatch Pool Offer in Satellite PIN 380015
    await BookingModel.findOneAndUpdate(
      { bookingNumber: 'PL-2026-44E4' },
      {
        $set: {
          bookingNumber: 'PL-2026-44E4',
          customerId: demoCust._id,
          customerName: 'Mohit Rathore',
          customerPhoneMasked: '98••••23',
          patientName: 'Mohit Rathore',
          state: 'Gujarat',
          city: 'Ahmedabad',
          pincode: '380015',
          addressSummary: '402 Titanium City Center, Satellite, Ahmedabad',
          collectionMethod: 'HOME',
          collectionLocation: { type: 'Point', coordinates: [72.5234, 23.0305] },
          laboratoryId: kaveriLab._id,
          laboratoryName: kaveriLab.name,
          testsSummary: ['Comprehensive Full Body Checkup', 'Vitamin D'],
          appointmentDate: todayIst,
          appointmentSlot: '11:00 – 12:00',
          acceptanceStatus: 'ACCEPTED',
          acceptanceDeadline: fifteenMinsFromNow,
          status: 'AGENT_ASSIGNMENT_PENDING',
          paymentStatus: 'PAID',
          totalPaise: 139900,
          leadSource: 'CUSTOMER_DIRECT',
        },
        $unset: {
          assignedAgentId: 1,
          assignedAgentName: 1,
          declinedAgentIds: 1,
          pinVerifiedAt: 1,
          pinVerifiedByAgentId: 1,
          handover: 1,
        },
      },
      { upsert: true },
    );

    // 2. Arrived Doorstep Visit Today (ready for 4-digit PIN 4242 + Cash/UPI + Collect)
    await BookingModel.findOneAndUpdate(
      { bookingNumber: 'PL-2026-2001' },
      {
        $set: {
          bookingNumber: 'PL-2026-2001',
          customerId: demoCust._id,
          customerName: 'Siddharth Joshi',
          customerPhoneMasked: '98••••23',
          patientName: 'Siddharth Joshi',
          state: 'Gujarat',
          city: 'Ahmedabad',
          pincode: '380015',
          addressSummary: 'B-204 Venus Atlantis, Prahlad Nagar, Ahmedabad',
          collectionMethod: 'HOME',
          collectionLocation: { type: 'Point', coordinates: [72.5112, 23.0128] },
          laboratoryId: kaveriLab._id,
          laboratoryName: kaveriLab.name,
          assignedAgentId: prakashAgent._id,
          assignedAgentName: prakashAgent.fullName,
          createdByAgentId: prakashAgent._id,
          createdByAgentName: prakashAgent.fullName,
          leadSource: 'AGENT_SELF_COLLECT',
          testsSummary: ['Diabetes & Heart Care Panel', 'CBC'],
          appointmentDate: todayIst,
          appointmentSlot: '08:00 – 09:00',
          acceptanceStatus: 'ACCEPTED',
          status: 'AGENT_ARRIVED',
          paymentStatus: 'PENDING',
          totalPaise: 119900,
        },
        $unset: {
          pinVerifiedAt: 1,
          pinVerifiedByAgentId: 1,
          paymentCollectedByAgentId: 1,
          paymentCollectionMode: 1,
          paymentCollectionRef: 1,
          paymentCollectedAt: 1,
          handover: 1,
        },
      },
      { upsert: true },
    );

    // 3. In-Transit Specimen Today (ready for Lab Handover CoC)
    const transitBk = await BookingModel.findOneAndUpdate(
      { bookingNumber: 'PL-2026-2002' },
      {
        bookingNumber: 'PL-2026-2002',
        customerId: demoCust._id,
        customerName: 'Meera Desai',
        customerPhoneMasked: '98••••23',
        patientName: 'Meera Desai',
        state: 'Gujarat',
        city: 'Ahmedabad',
        pincode: '380009',
        addressSummary: '18 Swastik Society, Navrangpura, Ahmedabad',
        collectionMethod: 'HOME',
        collectionLocation: { type: 'Point', coordinates: [72.5592, 23.0372] },
        laboratoryId: kaveriLab._id,
        laboratoryName: kaveriLab.name,
        assignedAgentId: prakashAgent._id,
        assignedAgentName: prakashAgent.fullName,
        createdByAgentId: prakashAgent._id,
        createdByAgentName: prakashAgent.fullName,
        leadSource: 'AGENT_SELF_COLLECT',
        testsSummary: ['Thyroid Profile', 'Complete Blood Count (CBC)'],
        appointmentDate: todayIst,
        appointmentSlot: '07:00 – 08:00',
        acceptanceStatus: 'ACCEPTED',
        pinVerifiedAt: new Date(Date.now() - 45 * 60_000),
        pinVerifiedByAgentId: prakashAgent._id,
        status: 'SAMPLE_IN_TRANSIT',
        paymentStatus: 'PAID',
        totalPaise: 89900,
      },
      { upsert: true, new: true },
    );

    if (transitBk) {
      await SampleModel.findOneAndUpdate(
        { sampleCode: 'SMP-2026-9002' },
        {
          sampleCode: 'SMP-2026-9002',
          bookingId: transitBk._id,
          bookingNumber: transitBk.bookingNumber,
          barcode: 'BAR-2002-EDTA',
          sampleType: 'EDTA Purple Top (CBC / HbA1c)',
          containerType: 'EDTA Purple Top (CBC / HbA1c)',
          fastingConfirmed: true,
          quantityMl: 4.5,
          condition: 'GOOD',
          laboratoryId: kaveriLab._id,
          laboratoryName: kaveriLab.name,
          collectedByAgentId: prakashAgent._id,
          collectedByName: prakashAgent.fullName,
          currentCustodyHolder: prakashAgent.fullName,
          status: 'IN_TRANSIT',
          collectedAt: new Date(Date.now() - 35 * 60_000),
          custodyEvents: [
            {
              eventType: 'SAMPLE_COLLECTED_AND_IN_TRANSIT',
              actorName: prakashAgent.fullName,
              actorRole: 'COLLECTION_AGENT',
              notes: 'BAR-2002-EDTA • 4.5mL • Cold-chain pouch at 4°C',
              timestamp: new Date(Date.now() - 35 * 60_000),
            },
          ],
        },
        { upsert: true },
      );
    }

    // 4. Delivered Self-Collect (counts toward Gold Champion & Wallet)
    const doneBk = await BookingModel.findOneAndUpdate(
      { bookingNumber: 'PL-2026-2003' },
      {
        bookingNumber: 'PL-2026-2003',
        customerId: demoCust._id,
        customerName: 'Kiranbhai Parekh',
        customerPhoneMasked: '98••••23',
        patientName: 'Kiranbhai Parekh',
        state: 'Gujarat',
        city: 'Ahmedabad',
        pincode: '380015',
        addressSummary: '7 Goyal Intercity, Drive-In Road, Ahmedabad',
        collectionMethod: 'HOME',
        laboratoryId: kaveriLab._id,
        laboratoryName: kaveriLab.name,
        assignedAgentId: prakashAgent._id,
        assignedAgentName: prakashAgent.fullName,
        createdByAgentId: prakashAgent._id,
        createdByAgentName: prakashAgent.fullName,
        leadSource: 'AGENT_SELF_COLLECT',
        testsSummary: ["Women's Wellness Advance Package"],
        appointmentDate: yesterdayIst,
        appointmentSlot: '08:00 – 09:00',
        acceptanceStatus: 'ACCEPTED',
        status: 'SAMPLE_ACCEPTED',
        paymentStatus: 'PAID',
        totalPaise: 159900,
      },
      { upsert: true, new: true },
    );

    // 5. Completed Lead-Only Referral (counts toward Business Catalyst tier)
    const leadBk = await BookingModel.findOneAndUpdate(
      { bookingNumber: 'PL-2026-2004' },
      {
        bookingNumber: 'PL-2026-2004',
        customerId: demoCust._id,
        customerName: 'Hetalben Shah',
        customerPhoneMasked: '98••••23',
        patientName: 'Hetalben Shah',
        state: 'Gujarat',
        city: 'Ahmedabad',
        pincode: '380009',
        addressSummary: '104 Commerce Six Road, Navrangpura, Ahmedabad',
        collectionMethod: 'HOME',
        laboratoryId: kaveriLab._id,
        laboratoryName: kaveriLab.name,
        createdByAgentId: prakashAgent._id,
        createdByAgentName: prakashAgent.fullName,
        assignedAgentName: 'Pool Partner (Demo)',
        leadSource: 'AGENT_LEAD_ONLY',
        testsSummary: ['Comprehensive Full Body Checkup'],
        appointmentDate: twoDaysAgoIst,
        appointmentSlot: '09:00 – 10:00',
        acceptanceStatus: 'ACCEPTED',
        status: 'COMPLETED',
        paymentStatus: 'PAID',
        totalPaise: 179900,
      },
      { upsert: true, new: true },
    );

    // 6. Seed Wallet Earnings + Completed Payout History
    const threeDaysAgo = new Date(Date.now() - 3 * 86400000);
    const pastPayout = await PayoutModel.findOneAndUpdate(
      { agentId: prakashAgent._id, utr: 'UTR2026HDFC8812' },
      {
        agentId: prakashAgent._id,
        periodLabel: 'Weekly Settlement (Dec W3)',
        periodStart: new Date(Date.now() - 10 * 86400000),
        periodEnd: threeDaysAgo,
        totalPaise: 30000,
        status: 'COMPLETED',
        payoutMethod: 'UPI',
        destinationMasked: 'prakash.patel@okhdfc',
        utr: 'UTR2026HDFC8812',
        completedAt: threeDaysAgo,
        createdBy: agentUser._id,
      },
      { upsert: true, new: true },
    );

    if (doneBk) {
      await EarningTransactionModel.findOneAndUpdate(
        { agentId: prakashAgent._id, bookingId: doneBk._id },
        {
          $set: {
            agentId: prakashAgent._id,
            bookingId: doneBk._id,
            bookingNumber: doneBk.bookingNumber,
            baseFeePaise: 15000,
            distanceFeePaise: 2500,
            distanceKm: 4.5,
            incentivesPaise: 0,
            adjustmentsPaise: 0,
            totalPaise: 17500,
            status: 'APPROVED',
            approvedAt: new Date(Date.now() - 12 * 3600 * 1000),
            remarks: 'Approved collection fee ready for withdrawal',
          },
          $unset: { payoutId: 1, paidAt: 1 },
        },
        { upsert: true },
      );
    }

    if (transitBk) {
      await EarningTransactionModel.findOneAndUpdate(
        { agentId: prakashAgent._id, bookingId: transitBk._id },
        {
          agentId: prakashAgent._id,
          bookingId: transitBk._id,
          bookingNumber: transitBk.bookingNumber,
          baseFeePaise: 15000,
          distanceFeePaise: 0,
          distanceKm: 1.8,
          incentivesPaise: 0,
          adjustmentsPaise: 0,
          totalPaise: 15000,
          status: 'PENDING',
          generatedAt: new Date(),
          remarks: 'Today collection — pending Lab QC acceptance',
        },
        { upsert: true },
      );
    }

    if (leadBk && pastPayout) {
      await EarningTransactionModel.findOneAndUpdate(
        { agentId: prakashAgent._id, bookingId: leadBk._id },
        {
          agentId: prakashAgent._id,
          bookingId: leadBk._id,
          bookingNumber: leadBk.bookingNumber,
          baseFeePaise: 30000,
          distanceFeePaise: 0,
          distanceKm: 0,
          incentivesPaise: 0,
          adjustmentsPaise: 0,
          totalPaise: 30000,
          status: 'PAID',
          payoutId: pastPayout._id,
          paidAt: threeDaysAgo,
          generatedAt: threeDaysAgo,
          remarks: 'Lead referral payout disbursed via UPI',
        },
        { upsert: true },
      );
    }

    await NotificationModel.findOneAndUpdate(
      { recipientUserId: agentUser._id, type: 'DISPATCH_OFFER' },
      {
        recipientUserId: agentUser._id,
        recipientPortalScope: 'agent',
        type: 'DISPATCH_OFFER',
        title: 'New Pickup Request in PIN 380015 (PL-2026-44E4)',
        message: 'Prepaid ₹1,399 Comprehensive Full Body Checkup ready to accept.',
        entityType: 'Booking',
        isRead: false,
      },
      { upsert: true },
    );
  }

  await RewardLedgerModel.findOneAndUpdate(
    { entryCode: 'RWD-2026-201' },
    {
      entryCode: 'RWD-2026-201',
      customerName: 'Prakash Patel (Demo)',
      type: 'REWARD_POINTS',
      amountPaise: 25000,
      points: 250,
      reason: 'Zero Hemolysis Weekly Hygiene Streak Bonus (Demo)',
      createdBy: 'system',
    },
    { upsert: true },
  );

  await RewardLedgerModel.findOneAndUpdate(
    { entryCode: 'RWD-2026-101' },
    {
      entryCode: 'RWD-2026-101',
      customerName: 'Aarav Sharma (Demo)',
      type: 'REWARD_POINTS',
      amountPaise: 10000,
      points: 100,
      reason: 'First preventive health package completion bonus (Demo)',
      createdBy: 'system',
    },
    { upsert: true },
  );

  const flags = [
    { key: 'prescription_ocr_assistant', description: 'Enable OCR-assisted prescription parsing (requires confirmation)', enabled: false, updatedBy: 'system' },
    { key: 'multilingual_gu_hi', description: 'Enable Gujarati and Hindi UI localization', enabled: true, updatedBy: 'system' },
    { key: 'abdm_health_locker', description: 'Optional ABDM integration (requires approval)', enabled: false, updatedBy: 'system' },
  ];
  for (const f of flags) {
    await FeatureFlagModel.findOneAndUpdate({ key: f.key }, f, { upsert: true });
  }

  await PlatformSettingModel.findOneAndUpdate(
    { key: 'dispatch_sla_minutes' },
    { key: 'dispatch_sla_minutes', category: 'Operations', value: '10', description: 'Unaccepted booking SLA threshold in minutes' },
    { upsert: true },
  );

  const platformDefaults = [
    { key: 'gateway_mdr_pct', category: 'Finance', value: '2.90', description: 'Payment Gateway MDR %' },
    { key: 'gateway_processing_pct', category: 'Finance', value: '0.99', description: 'Payment Reconciliation Charge %' },
    { key: 'support_phone', category: 'Support & Booking Assistance', value: '+91 1800-000-2400', description: 'Customer helpline numbers (comma separated)' },
    { key: 'support_whatsapp', category: 'Support & Booking Assistance', value: '9118000002400', description: 'WhatsApp expert number with country code' },
    { key: 'support_email', category: 'Support & Booking Assistance', value: 'care@pathlinehealth.in', description: 'Official support emails (comma separated)' },
  ];
  for (const s of platformDefaults) {
    await PlatformSettingModel.findOneAndUpdate({ key: s.key }, s, { upsert: true });
  }

  const devReviews = [
    {
      displayName: 'Aarav S.',
      city: 'Ahmedabad',
      state: 'Gujarat',
      rating: 5,
      comment: 'Comparing partner laboratories in Satellite was straightforward, and the phlebotomist arrived right inside the morning slot.',
      reviewTarget: 'PLATFORM',
      verifiedBooking: true,
      consentToPublicDisplay: true,
      moderationStatus: 'APPROVED',
      isDevSeed: true,
    },
    {
      displayName: 'Meera P.',
      city: 'Surat',
      state: 'Gujarat',
      rating: 5,
      comment: 'Booked a home collection for my parents. Clear pricing upfront with no hidden charges and easy digital report download.',
      reviewTarget: 'COLLECTION',
      verifiedBooking: true,
      consentToPublicDisplay: true,
      moderationStatus: 'APPROVED',
      isDevSeed: true,
    },
    {
      displayName: 'Rohan K.',
      city: 'Mumbai',
      state: 'Maharashtra',
      rating: 5,
      comment: 'Really liked being able to check report turnaround times across labs before picking a slot.',
      reviewTarget: 'LABORATORY',
      verifiedBooking: true,
      consentToPublicDisplay: true,
      moderationStatus: 'APPROVED',
      isDevSeed: true,
    },
    {
      displayName: 'Neha D.',
      city: 'Ahmedabad',
      state: 'Gujarat',
      rating: 4,
      comment: 'Status updates from sample pickup to lab receipt were clear and saved me multiple follow-up calls.',
      reviewTarget: 'PLATFORM',
      verifiedBooking: true,
      consentToPublicDisplay: true,
      moderationStatus: 'APPROVED',
      isDevSeed: true,
    },
    {
      displayName: 'Vikram N.',
      city: 'Bengaluru',
      state: 'Karnataka',
      rating: 5,
      comment: 'The collection professional verified my booking details politely and followed proper hygiene protocols.',
      reviewTarget: 'COLLECTION',
      verifiedBooking: true,
      consentToPublicDisplay: true,
      moderationStatus: 'APPROVED',
      isDevSeed: true,
    },
    {
      displayName: 'Priya M.',
      city: 'Vadodara',
      state: 'Gujarat',
      rating: 5,
      comment: 'Uploaded my prescription and got quick guidance on selecting the right package from an accredited lab.',
      reviewTarget: 'PLATFORM',
      verifiedBooking: true,
      consentToPublicDisplay: true,
      moderationStatus: 'APPROVED',
      isDevSeed: true,
    },
    {
      displayName: 'Siddharth R.',
      city: 'Delhi NCR',
      state: 'Delhi',
      rating: 4,
      comment: 'Clean checkout flow, transparent collection fee, and my report was ready in the My Reports section the same evening.',
      reviewTarget: 'LABORATORY',
      verifiedBooking: true,
      consentToPublicDisplay: true,
      moderationStatus: 'APPROVED',
      isDevSeed: true,
    },
    {
      displayName: 'Ananya G.',
      city: 'Ahmedabad',
      state: 'Gujarat',
      rating: 5,
      comment: 'Managing separate family profiles under one account made scheduling annual checkups effortless.',
      reviewTarget: 'PLATFORM',
      verifiedBooking: true,
      consentToPublicDisplay: true,
      moderationStatus: 'APPROVED',
      isDevSeed: true,
    },
    {
      displayName: 'Karan T.',
      city: 'Mumbai',
      state: 'Maharashtra',
      rating: 5,
      comment: 'Punctual home visit at 7 AM and clear fasting instructions shown before booking.',
      reviewTarget: 'COLLECTION',
      verifiedBooking: true,
      consentToPublicDisplay: true,
      moderationStatus: 'APPROVED',
      isDevSeed: true,
    },
    {
      displayName: 'Divya B.',
      city: 'Surat',
      state: 'Gujarat',
      rating: 5,
      comment: 'Everything from lab selection to secure report access felt organized and reliable.',
      reviewTarget: 'PLATFORM',
      verifiedBooking: true,
      consentToPublicDisplay: true,
      moderationStatus: 'APPROVED',
      isDevSeed: true,
    },
  ];
  for (const rev of devReviews) {
    await CustomerReviewModel.findOneAndUpdate(
      { displayName: rev.displayName, city: rev.city, isDevSeed: true },
      rev,
      { upsert: true },
    );
  }

  console.log('Seed completed successfully.');
  await mongoose.disconnect();
}

runSeed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
