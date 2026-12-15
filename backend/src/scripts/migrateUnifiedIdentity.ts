import 'dotenv/config';
import mongoose from 'mongoose';
import {
  DEFAULT_ROLE_PERMISSIONS,
  resolvePortalAudienceForRole,
} from '@pathline/shared-types';
import { env } from '../config/env.js';
import { UserModel } from '../models/User.js';
import { CustomerAccountModel } from '../models/CustomerBooking.js';
import { CollectionAgentModel, LaboratoryModel } from '../models/Partner.js';

export async function runUnifiedIdentityMigration(options?: { dryRun?: boolean }) {
  const dryRun = Boolean(options?.dryRun);
  const summary = {
    usersNormalized: 0,
    customersLinkedToUsers: 0,
    labsLinkedToAdmins: 0,
    agentsLinkedToAdmins: 0,
  };

  if (mongoose.connection.readyState !== 1) {
    await mongoose.connect(env.MONGO_URI);
  }

  // 1. Normalize all existing UserModel documents to canonical multi-role/scope schema
  const users = await UserModel.find();
  for (const user of users) {
    let dirty = false;
    const desiredRoles = Array.from(new Set([user.role, ...(user.roles ?? [])].filter(Boolean)));
    if (JSON.stringify(desiredRoles) !== JSON.stringify(user.roles ?? [])) {
      user.roles = desiredRoles;
      dirty = true;
    }

    const desiredScopes = Array.from(
      new Set(
        [
          user.portalScope,
          ...(user.portalScopes ?? []),
          ...desiredRoles.map((r) => resolvePortalAudienceForRole(r, null)),
        ].filter(Boolean),
      ),
    );
    if (JSON.stringify(desiredScopes) !== JSON.stringify(user.portalScopes ?? [])) {
      user.portalScopes = desiredScopes;
      dirty = true;
    }

    if (typeof user.tokenVersion !== 'number') {
      user.tokenVersion = 0;
      dirty = true;
    }

    if (user.portalScope === 'laboratory' && user.laboratoryName && !user.laboratoryId) {
      const lab = await LaboratoryModel.findOne({ name: user.laboratoryName }).select('_id').lean();
      if (lab) {
        user.laboratoryId = lab._id;
        dirty = true;
      }
    }

    if (user.portalScope === 'agent' && user.phone && !user.collectionAgentId) {
      const agent = await CollectionAgentModel.findOne({ phone: user.phone }).select('_id').lean();
      if (agent) {
        user.collectionAgentId = agent._id;
        dirty = true;
      }
    }

    if (dirty) {
      summary.usersNormalized += 1;
      if (!dryRun) await user.save();
    }
  }

  // 2. Link legacy CustomerAccount records into centralized UserModel
  const customers = await CustomerAccountModel.find({ userId: { $exists: false } });
  for (const customer of customers) {
    const existingUser = await UserModel.findOne({
      $or: [
        { phone: customer.phone },
        ...(customer.email ? [{ email: customer.email.toLowerCase() }] : []),
      ],
    });
    if (existingUser) {
      if (!dryRun) {
        customer.userId = existingUser._id;
        await customer.save();
      }
      summary.customersLinkedToUsers += 1;
      continue;
    }

    summary.customersLinkedToUsers += 1;
    if (!dryRun) {
      const created = await UserModel.create({
        phone: customer.phone,
        email: customer.email?.toLowerCase(),
        fullName: customer.fullName || 'Pathline Patient',
        role: 'PATIENT',
        roles: ['PATIENT'],
        portalScope: 'customer',
        portalScopes: ['customer'],
        scopeType: 'REGIONAL',
        customerAccountId: customer._id,
        permissions: [...(DEFAULT_ROLE_PERMISSIONS.PATIENT ?? [])],
        status: customer.status === 'ACTIVE' ? 'ACTIVE' : 'SUSPENDED',
      });
      customer.userId = created._id;
      await customer.save();
    }
  }

  // 3. Map unassigned Laboratories & Collection Agents to matching regional Admins
  const activeAdmins = await UserModel.find({ portalScope: 'admin', status: 'ACTIVE' }).lean();
  const labsWithoutAdmin = await LaboratoryModel.find({ managingAdminId: { $exists: false } });
  for (const lab of labsWithoutAdmin) {
    const matchedAdmin = activeAdmins.find(
      (a) =>
        a.assignedCities?.includes(lab.city) ||
        a.assignedStates?.includes(lab.state) ||
        a.assignedPincodes?.some((p) => lab.pincodes.includes(p)),
    );
    if (matchedAdmin) {
      summary.labsLinkedToAdmins += 1;
      if (!dryRun) {
        lab.managingAdminId = matchedAdmin._id;
        lab.authorizedAdminIds = [matchedAdmin._id];
        await lab.save();
        await UserModel.findByIdAndUpdate(matchedAdmin._id, {
          $addToSet: { assignedLaboratoryIds: lab._id },
        });
      }
    }
  }

  const agentsWithoutAdmin = await CollectionAgentModel.find({
    managingAdminId: { $exists: false },
  });
  for (const agent of agentsWithoutAdmin) {
    const matchedAdmin = activeAdmins.find(
      (a) =>
        a.assignedCities?.includes(agent.city) ||
        a.assignedStates?.includes(agent.state) ||
        a.assignedPincodes?.some((p) => agent.pincodes.includes(p)),
    );
    if (matchedAdmin) {
      summary.agentsLinkedToAdmins += 1;
      if (!dryRun) {
        agent.managingAdminId = matchedAdmin._id;
        agent.authorizedAdminIds = [matchedAdmin._id];
        await agent.save();
        await UserModel.findByIdAndUpdate(matchedAdmin._id, {
          $addToSet: { assignedAgentIds: agent._id },
        });
      }
    }
  }

  return summary;
}

const isCli = process.argv[1]?.includes('migrateUnifiedIdentity');
if (isCli) {
  const dryRun = process.argv.includes('--dry-run');
  runUnifiedIdentityMigration({ dryRun })
    .then(async (res) => {
      console.log(JSON.stringify({ dryRun, ...res }, null, 2));
      await mongoose.disconnect();
    })
    .catch(async (err) => {
      console.error(err);
      await mongoose.disconnect();
      process.exit(1);
    });
}
