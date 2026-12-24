import { bhashSmsProvider } from './BhashSMSProvider.js';
import { normalizeIndianMobile10 } from './SMSConfigurationValidator.js';
import { SmsNotificationRecordModel } from '../../models/SmsNotification.js';

const MAX_DLR_CHECKS = 8;

export class SMSDeliveryReportService {
  static async refreshRecordDlr(
    recordIdOrNotificationId: string,
    phoneOverride10?: string,
  ): Promise<{
    found: boolean;
    status?: string;
    dlrRawStatus?: string;
    simulated?: boolean;
    errorMessage?: string;
  }> {
    const query = recordIdOrNotificationId.startsWith('SMS-')
      ? { notificationId: recordIdOrNotificationId }
      : { _id: recordIdOrNotificationId };
    const record = await SmsNotificationRecordModel.findOne(query);
    if (!record) return { found: false, errorMessage: 'SMS record not found.' };

    if (['DELIVERED', 'PERMANENT_FAILURE', 'SIMULATED'].includes(record.status)) {
      return {
        found: true,
        status: record.status,
        dlrRawStatus: record.dlrRawStatus ?? record.status,
        simulated: record.provider === 'BHASH_TEST_ADAPTER',
      };
    }

    if (!record.providerMessageId) {
      return {
        found: true,
        status: record.status,
        dlrRawStatus: 'NO_PROVIDER_MESSAGE_ID',
        errorMessage: 'Provider message ID is not recorded for this submission.',
      };
    }

    const phone10 =
      phoneOverride10 && normalizeIndianMobile10(phoneOverride10)
        ? normalizeIndianMobile10(phoneOverride10)!
        : '';

    const dlr = await bhashSmsProvider.getDeliveryReport({
      providerMessageId: record.providerMessageId,
      phone10,
    });

    // A missing endpoint or disabled transport is not a carrier lookup.
    if (dlr.simulated || dlr.errorCode === 'DLR_URL_NOT_CONFIGURED' || dlr.rawStatus === 'INSECURE_DLR_URL') {
      return { found: true, status: record.status, dlrRawStatus: dlr.rawStatus, errorMessage: dlr.errorMessage };
    }
    record.dlrCheckCount += 1;
    record.dlrLastCheckedAt = new Date();
    record.dlrRawStatus = dlr.rawStatus;
    if (dlr.queried || dlr.isTerminal) {
      record.status = dlr.internalStatus;
      if (dlr.deliveredAt) record.deliveredAt = dlr.deliveredAt;
      if (dlr.errorCode) record.sanitizedErrorCode = dlr.errorCode;
      if (dlr.errorMessage) record.sanitizedErrorMessage = dlr.errorMessage;
    }
    await record.save();

    return {
      found: true,
      status: record.status,
      dlrRawStatus: record.dlrRawStatus,
      simulated: dlr.simulated,
      errorMessage: dlr.errorMessage,
    };
  }

  static async pollPendingDeliveryReports(limit = 25): Promise<{
    checked: number;
    updatedToTerminal: number;
  }> {
    const minAgeCutoff = new Date(Date.now() - 60_000);
    const pending = await SmsNotificationRecordModel.find({
      status: { $in: ['API_ACCEPTED', 'UNKNOWN_DELIVERY'] },
      provider: 'BHASH',
      providerMessageId: { $exists: true, $ne: '' },
      dlrCheckCount: { $lt: MAX_DLR_CHECKS },
      $or: [
        { dlrLastCheckedAt: { $exists: false } },
        { dlrLastCheckedAt: { $lt: minAgeCutoff } },
      ],
    })
      .sort({ dlrLastCheckedAt: 1, sentAt: 1 })
      .limit(limit);

    let checked = 0;
    let updatedToTerminal = 0;
    for (const rec of pending) {
      checked += 1;
      const res = await this.refreshRecordDlr(rec.notificationId);
      if (res.status && ['DELIVERED', 'FAILED', 'PERMANENT_FAILURE'].includes(res.status)) {
        updatedToTerminal += 1;
      }
    }
    return { checked, updatedToTerminal };
  }
}
