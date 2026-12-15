import { BookingModel, MedicalReportModel } from '../models/Operations.js';
import { EscalationModel } from '../models/ControlTower.js';
import { StateModel } from '../models/Location.js';
import { PlatformSettingModel } from '../models/Governance.js';
import { dispatchNotification } from './notificationService.js';

export async function getConfiguredSlaThresholds(stateName?: string): Promise<{
  acceptanceMinutes: number;
  reportDelayHours: number;
}> {
  const [stateDoc, settingDoc] = await Promise.all([
    stateName ? StateModel.findOne({ name: stateName }).lean() : Promise.resolve(null),
    PlatformSettingModel.findOne({ key: 'sla_booking_acceptance_minutes' }).lean(),
  ]);

  const parsedGlobal = settingDoc ? Number(settingDoc.value) : NaN;
  const acceptanceMinutes =
    stateDoc?.slaAcceptanceMinutes ??
    (Number.isFinite(parsedGlobal) && parsedGlobal > 0 ? parsedGlobal : 10);
  const reportDelayHours = stateDoc?.slaReportDelayHours ?? 24;

  return { acceptanceMinutes, reportDelayHours };
}

export async function runSlaEscalationSweep(stateFilter?: string): Promise<{
  createdCount: number;
  checkedBookings: number;
  checkedReports: number;
}> {
  const { acceptanceMinutes, reportDelayHours } = await getConfiguredSlaThresholds(stateFilter);
  const bookingCutoff = new Date(Date.now() - acceptanceMinutes * 60_000);
  const reportCutoff = new Date(Date.now() - reportDelayHours * 60 * 60_000);

  const bookingQuery: Record<string, unknown> = {
    status: { $in: ['CONFIRMED', 'AGENT_ASSIGNMENT_PENDING'] },
    dispatchEligibleAt: { $lte: bookingCutoff },
  };
  if (stateFilter && stateFilter !== 'ALL') {
    bookingQuery.state = stateFilter;
  }

  const breachedBookings = await BookingModel.find(bookingQuery).limit(50).lean();
  let createdCount = 0;

  for (const bk of breachedBookings) {
    const uniqueKey = `SLA_ACCEPTANCE:${bk.bookingNumber}`;
    const exists = await EscalationModel.exists({ uniqueEventKey: uniqueKey });
    if (exists) continue;

    const elapsedMin = Math.max(
      1,
      Math.floor((Date.now() - new Date(bk.dispatchEligibleAt).getTime()) / 60_000),
    );
    const created = await EscalationModel.create({
      escalationCode: `SLA-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 90 + 10)}`,
      bookingNumber: bk.bookingNumber,
      slaRuleKey: 'BOOKING_ACCEPTANCE_SLA',
      uniqueEventKey: uniqueKey,
      assignedStateAdminId: bk.managingAdminId ? String(bk.managingAdminId) : undefined,
      state: bk.state,
      city: bk.city,
      category: 'SLA Dispatch Breach',
      priority: elapsedMin >= 30 ? 'CRITICAL' : 'HIGH',
      description: `Booking ${bk.bookingNumber} (${bk.city}) exceeded ${acceptanceMinutes}m acceptance SLA (${elapsedMin}m elapsed).`,
      raisedBy: 'sla-engine@pathlinehealth.in',
      status: 'OPEN',
    });

    createdCount += 1;
    await dispatchNotification({
      recipientUserId: bk.managingAdminId,
      recipientPortalScope: 'admin',
      type: 'SLA_BREACH',
      title: `SLA Breach: Booking #${bk.bookingNumber}`,
      message: `${bk.city} dispatch exceeded ${acceptanceMinutes}m SLA.`,
      entityType: 'Escalation',
      entityId: String(created._id),
    });
  }

  const overdueReports = await MedicalReportModel.find({
    status: { $in: ['AWAITING_SAMPLE', 'PROCESSING', 'AWAITING_CLINICAL_REVIEW', 'DELAYED'] },
    createdAt: { $lte: reportCutoff },
  })
    .limit(50)
    .lean();

  if (overdueReports.length > 0) {
    const relatedBookings = await BookingModel.find({
      bookingNumber: { $in: overdueReports.map((r) => r.bookingNumber) },
      ...(stateFilter && stateFilter !== 'ALL' ? { state: stateFilter } : {}),
    }).lean();
    const bkMap = new Map(relatedBookings.map((b) => [b.bookingNumber, b]));

    for (const rep of overdueReports) {
      const bk = bkMap.get(rep.bookingNumber);
      if (!bk) continue;
      const uniqueKey = `SLA_REPORT:${rep.reportNumber}`;
      const exists = await EscalationModel.exists({ uniqueEventKey: uniqueKey });
      if (exists) continue;

      await EscalationModel.create({
        escalationCode: `RPT-SLA-${Date.now().toString().slice(-5)}-${Math.floor(Math.random() * 90 + 10)}`,
        bookingNumber: rep.bookingNumber,
        slaRuleKey: 'REPORT_TAT_SLA',
        uniqueEventKey: uniqueKey,
        assignedStateAdminId: bk.managingAdminId ? String(bk.managingAdminId) : undefined,
        state: bk.state,
        city: bk.city,
        category: 'Report TAT Breach',
        priority: 'HIGH',
        description: `Report ${rep.reportNumber} (${rep.laboratoryName}) exceeded ${reportDelayHours}h turnaround commitment.`,
        raisedBy: 'sla-engine@pathlinehealth.in',
        status: 'OPEN',
      });
      createdCount += 1;
    }
  }

  return {
    createdCount,
    checkedBookings: breachedBookings.length,
    checkedReports: overdueReports.length,
  };
}
