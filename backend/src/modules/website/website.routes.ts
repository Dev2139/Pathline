import { Router, type Router as RouterType } from 'express';
import { z } from 'zod';
import {
  OfficeLocationModel,
  ContactEnquiryModel,
  JobOpeningModel,
  JobApplicationModel,
} from '../../models/Website.js';
import { LaboratoryModel } from '../../models/Partner.js';
import { sendSuccess } from '../../utils/response.js';
import { buildActiveStateRegexList } from '../../utils/franchiseCatalogue.js';

export const websiteRouter: RouterType = Router();

async function ensureDefaultOffices() {
  const count = await OfficeLocationModel.countDocuments();
  if (count > 0) return;

  await OfficeLocationModel.insertMany([
    {
      name: 'Pathline Diagnostics – Registered Office',
      slug: 'pathline-registered-office-haldwani',
      locationType: 'REGISTERED_OFFICE',
      addressLine1: 'Doon Test House Building, Near Sushila Tiwari Hospital, Dahariya',
      city: 'Haldwani',
      state: 'Uttarakhand',
      postalCode: '263139',
      country: 'India',
      directionsUrl:
        'https://www.google.com/maps/search/?api=1&query=Doon+Test+House+Building+Near+Sushila+Tiwari+Hospital+Haldwani+Uttarakhand+263139',
      isPublic: true,
      showInFooter: true,
      displayOrder: 1,
    },
    {
      name: 'Pathline Diagnostics – Corporate Office',
      slug: 'pathline-corporate-office-new-delhi',
      locationType: 'CORPORATE_OFFICE',
      addressLine1: 'RZ-B3/255, Shiv Main Market, Vijay Enclave',
      city: 'New Delhi',
      state: 'Delhi',
      postalCode: '110045',
      country: 'India',
      directionsUrl:
        'https://www.google.com/maps/search/?api=1&query=RZ-B3+255+Shiv+Main+Market+Vijay+Enclave+New+Delhi+110045',
      isPublic: true,
      showInFooter: true,
      displayOrder: 2,
    },
  ]);
}

websiteRouter.get('/locations', async (req, res, next) => {
  try {
    await ensureDefaultOffices();
    const activeStates = await buildActiveStateRegexList();
    const [offices, labs] = await Promise.all([
      OfficeLocationModel.find({ isPublic: true }).sort({ displayOrder: 1 }).lean(),
      LaboratoryModel.find({
        verificationStatus: 'APPROVED',
        isActive: true,
        businessModel: 'FRANCHISE',
        state: { $in: activeStates },
      })
        .select('name slug state city branchArea pincodes businessModel')
        .lean(),
    ]);

    const labLocations = labs.map((lab) => ({
      _id: String(lab._id),
      name: lab.name,
      slug: lab.slug,
      locationType: lab.businessModel === 'FRANCHISE' ? 'FRANCHISE_LAB' : 'PARTNER_LAB',
      addressLine1: lab.branchArea,
      city: lab.city,
      state: lab.state,
      postalCode: lab.pincodes?.[0] ?? '',
      country: 'India',
      directionsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        `${lab.name} ${lab.branchArea} ${lab.city} ${lab.state}`,
      )}`,
      bookable: true,
    }));

    const officeLocations = offices.map((o) => ({
      ...o,
      _id: String(o._id),
      bookable: false,
    }));

    sendSuccess(req, res, [...officeLocations, ...labLocations]);
  } catch (err) {
    next(err);
  }
});

websiteRouter.post('/contact', async (req, res, next) => {
  try {
    const body = z
      .object({
        fullName: z.string().min(2),
        email: z.string().email(),
        mobile: z.string().min(8),
        city: z.string().optional().default(''),
        enquiryType: z.string().min(2),
        subject: z.string().min(2),
        message: z.string().min(5),
      })
      .parse(req.body);

    const referenceNumber = `ENQ-${Date.now().toString().slice(-6)}`;
    const created = await ContactEnquiryModel.create({
      ...body,
      referenceNumber,
      status: 'NEW',
    });

    sendSuccess(
      req,
      res,
      { referenceNumber: created.referenceNumber, status: created.status },
      201,
    );
  } catch (err) {
    next(err);
  }
});

websiteRouter.get('/careers', async (req, res, next) => {
  try {
    const jobs = await JobOpeningModel.find({ isActive: true }).sort({ createdAt: -1 }).lean();
    sendSuccess(req, res, jobs);
  } catch (err) {
    next(err);
  }
});

websiteRouter.post('/careers/apply', async (req, res, next) => {
  try {
    const body = z
      .object({
        jobSlug: z.string().optional(),
        jobTitle: z.string().min(2),
        fullName: z.string().min(2),
        email: z.string().email(),
        mobile: z.string().min(8),
        currentCity: z.string().min(2),
        qualification: z.string().min(2),
        experience: z.string().min(1),
        coverLetter: z.string().optional(),
      })
      .parse(req.body);

    const referenceNumber = `APP-${Date.now().toString().slice(-6)}`;
    const created = await JobApplicationModel.create({
      ...body,
      referenceNumber,
      status: 'RECEIVED',
    });

    sendSuccess(
      req,
      res,
      { referenceNumber: created.referenceNumber, status: created.status },
      201,
    );
  } catch (err) {
    next(err);
  }
});
