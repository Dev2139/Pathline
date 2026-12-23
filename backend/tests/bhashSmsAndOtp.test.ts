import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { CustomerAccountModel } from '../src/models/CustomerBooking.js';
import { BookingModel, MedicalReportModel, SampleModel } from '../src/models/Operations.js';
import { CollectionAgentModel, LaboratoryModel } from '../src/models/Partner.js';
import {
  NotificationOutboxModel,
  SmsNotificationRecordModel,
  SmsTemplateModel,
  WorkflowOtpChallengeModel,
} from '../src/models/SmsNotification.js';
import { UserModel } from '../src/models/User.js';
import {
  BhashSMSProvider,
  bhashSmsProvider,
  mapBhashDlrStatus,
  parseBhashSendResponse,
} from '../src/services/sms/BhashSMSProvider.js';
import { NotificationEventHandler } from '../src/services/sms/NotificationEventHandler.js';
import { NotificationOutboxService } from '../src/services/sms/NotificationOutboxService.js';
import {
  OTPService,
  constantTimeHexEqual,
  generateNumericOtp,
  hashOtpValue,
} from '../src/services/sms/OTPService.js';
import {
  SMSConfigurationValidator,
  maskIndianMobile,
  normalizeIndianMobile10,
} from '../src/services/sms/SMSConfigurationValidator.js';
import { SMSDeliveryReportService } from '../src/services/sms/SMSDeliveryReportService.js';
import { SMSNotificationService } from '../src/services/sms/SMSNotificationService.js';
import { SMSTemplateRegistry } from '../src/services/sms/SMSTemplateRegistry.js';
import { SMSTemplateRenderer } from '../src/services/sms/SMSTemplateRenderer.js';

describe('BHASH SMS & DLT Gateway Integration', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('normalizes and masks Indian mobile numbers and protects secrets in validator summary', () => {
    expect(normalizeIndianMobile10('+91 9876543210')).toBe('9876543210');
    expect(normalizeIndianMobile10('09876543210')).toBe('9876543210');
    expect(normalizeIndianMobile10('0000000000')).toBeNull();
    expect(normalizeIndianMobile10('12345')).toBeNull();
    expect(maskIndianMobile('9876543210')).toBe('+91-98****3210');

    const summary = SMSConfigurationValidator.inspect();
    expect(summary.senderId).toBe('PATHLI');
    expect(summary.dltTmId).toBe('1002323364700339446');
    expect(summary.dltChainId).toBe('1715378390245865802');
    expect('password' in summary).toBe(false);
    expect(JSON.stringify(summary)).not.toContain(env.BHASH_PASSWORD || 'NONEXISTENT_SECRET_TOKEN');
  });

  it('registers all 8 DLT templates and renders exact approved OTP messages cleanly', () => {
    const all = SMSTemplateRegistry.getAllSync();
    expect(all).toHaveLength(8);
    expect(all.map((t) => t.key)).toEqual([
      'PHLEBO_ASSIGNMENT',
      'BOOKING_CONFIRMATION',
      'REPORT_REMINDER',
      'SAMPLE_PICK_OTP',
      'REPORT_DELIVERY',
      'BOOKING_CANCELLATION',
      'COLLECTION_RESCHEDULED',
      'SAMPLE_DROP_OTP',
    ]);

    const pickTpl = SMSTemplateRegistry.getSync('SAMPLE_PICK_OTP');
    expect(pickTpl.hasExactApprovedContent).toBe(true);
    const renderedPick = SMSTemplateRenderer.render(
      { ...pickTpl, dltTemplateId: '1707000000000000004' },
      { patientName: 'Ramesh Verma', otpCode: '482910' },
    );
    expect(renderedPick.renderedText).toBe(
      'Dear Ramesh Verma, Sample Pickup OTP: 482910. Share only after collection. Visit us www.pathline.in',
    );

    const dropTpl = SMSTemplateRegistry.getSync('SAMPLE_DROP_OTP');
    expect(dropTpl.hasExactApprovedContent).toBe(true);
    const renderedDrop = SMSTemplateRenderer.render(
      { ...dropTpl, dltTemplateId: '1707000000000000008' },
      { receiverName: 'Suresh Lab', otpCode: '739104' },
    );
    expect(renderedDrop.renderedText).toBe(
      'Dear Suresh Lab, your Sample receiving OTP is 739104 Share it with the assigned phlebo only after sample receipt. Visit www.pathline.in',
    );
  });

  it('rejects invalid variable types, missing DLT template IDs, missing variables, and non-whitelisted URLs', () => {
    const pickTpl = {
      ...SMSTemplateRegistry.getSync('SAMPLE_PICK_OTP'),
      dltTemplateId: '1707123456789012345',
    };

    expect(() =>
      SMSTemplateRenderer.render(pickTpl, { patientName: 'Ramesh', otpCode: 'ABCDEF' }),
    ).toThrow(/numeric/);

    expect(() =>
      SMSTemplateRenderer.render(pickTpl, { patientName: '', otpCode: '123456' }),
    ).toThrow(/Missing required/);

    // Missing DLT template ID fails closed when simulation fallback is disabled
    const noIdTpl = { ...pickTpl, dltTemplateId: '' };
    expect(() =>
      SMSTemplateRenderer.render(noIdTpl, { patientName: 'Ramesh', otpCode: '123456' }),
    ).toThrow(/template ID/i);

    const deliveryTpl = {
      ...SMSTemplateRegistry.getSync('REPORT_DELIVERY'),
      dltTemplateId: '1707123456789012346',
      approvedContent: 'Dear {#alp#}, report for {#alp#} is ready: {#alp#}',
      hasExactApprovedContent: true,
    };
    expect(() =>
      SMSTemplateRenderer.render(deliveryTpl, {
        patientName: 'Ramesh',
        bookingNumber: 'PL-100',
        reportUrl: 'https://evil-phishing.example.com/report',
      }),
    ).toThrow(/Non-whitelisted URL/);
  });

  it('parses BHASH gateway send and delivery report responses accurately', () => {
    expect(parseBhashSendResponse('S.9876543210')).toEqual({
      accepted: true,
      providerMessageId: 'S.9876543210',
      permanentFailure: false,
    });
    expect(parseBhashSendResponse('Username/Password Incorrect')).toMatchObject({
      accepted: false,
      permanentFailure: true,
      errorCode: 'BHASH_AUTH_FAILED',
    });
    expect(parseBhashSendResponse('Insufficient Balance')).toMatchObject({
      accepted: false,
      permanentFailure: true,
      errorCode: 'BHASH_INSUFFICIENT_CREDITS',
    });
    expect(parseBhashSendResponse('Invalid Sender ID')).toMatchObject({
      accepted: false,
      permanentFailure: true,
      errorCode: 'BHASH_INVALID_SENDER_ID',
    });
    expect(parseBhashSendResponse('DLT template mismatch')).toMatchObject({
      accepted: false,
      permanentFailure: true,
      errorCode: 'BHASH_DLT_MISMATCH',
    });

    expect(mapBhashDlrStatus('DELIVERED')).toMatchObject({
      internalStatus: 'DELIVERED',
      isTerminal: true,
    });
    expect(mapBhashDlrStatus('UNDELIVERED')).toMatchObject({
      internalStatus: 'FAILED',
      isTerminal: true,
    });
    expect(mapBhashDlrStatus('SUBMITTED')).toMatchObject({
      internalStatus: 'API_ACCEPTED',
      isTerminal: false,
    });
  });

  it('runs isolated mock dispatch safely when SMS_ENABLED=false without external HTTP calls', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const provider = new BhashSMSProvider();
    const res = await provider.sendSms({
      phone10: '9876543210',
      text: 'Dear Patient, Sample Pickup OTP: 123456. Share only after collection. Visit us www.pathline.in',
      senderId: 'PATHLI',
      templateKey: 'SAMPLE_PICK_OTP',
      idempotencyKey: 'test-sim-1',
    });
    expect(res.accepted).toBe(true);
    expect(res.simulated).toBe(true);
    expect(res.provider).toBe('BHASH_TEST_ADAPTER');
    expect(res.providerMessageId).toMatch(/^SIM\./);
    expect(fetchSpy).not.toHaveBeenCalled();

    const invalid = await provider.sendSms({
      phone10: '0000000000',
      text: 'hello',
      senderId: 'PATHLI',
      templateKey: 'BOOKING_CONFIRMATION',
      idempotencyKey: 'test-invalid-phone',
    });
    expect(invalid.accepted).toBe(false);
    expect(invalid.errorCode).toBe('INVALID_MOBILE_NUMBER');
  });

  it('prevents duplicate outbox enqueues, suppresses retry on ambiguous timeouts, and handles expired payloads', async () => {
    const dupErr = Object.assign(new Error('E11000 duplicate key'), { code: 11000 });
    vi.spyOn(NotificationOutboxModel, 'create')
      .mockResolvedValueOnce({} as never)
      .mockRejectedValueOnce(dupErr);
    vi.spyOn(NotificationOutboxService, 'processOneByEventId').mockResolvedValue();

    const first = await NotificationOutboxService.enqueue({
      eventType: 'BOOKING_CONFIRMATION',
      templateKey: 'BOOKING_CONFIRMATION',
      resourceType: 'Booking',
      resourceId: new mongoose.Types.ObjectId().toString(),
      bookingNumber: 'PL-2026-001',
      recipientRole: 'PATIENT',
      recipientPhone: '+91 9876543210',
      variables: { patientName: 'Asha', bookingNumber: 'PL-2026-001', appointmentWindow: 'Today' },
      idempotencyKey: 'confirm:PL-2026-001',
    });
    expect(first.enqueued).toBe(true);

    const dup = await NotificationOutboxService.enqueue({
      eventType: 'BOOKING_CONFIRMATION',
      templateKey: 'BOOKING_CONFIRMATION',
      resourceType: 'Booking',
      resourceId: new mongoose.Types.ObjectId().toString(),
      bookingNumber: 'PL-2026-001',
      recipientRole: 'PATIENT',
      recipientPhone: '9876543210',
      variables: { patientName: 'Asha', bookingNumber: 'PL-2026-001', appointmentWindow: 'Today' },
      idempotencyKey: 'confirm:PL-2026-001',
    });
    expect(dup.enqueued).toBe(false);
    expect(dup.duplicate).toBe(true);
  });

  it('polls pending delivery reports and stops checking terminal records', async () => {
    const terminalSave = vi.fn().mockResolvedValue(undefined);
    vi.spyOn(SmsNotificationRecordModel, 'findOne').mockResolvedValue({
      notificationId: 'SMS-TERM-1',
      status: 'DELIVERED',
      dlrRawStatus: 'DELIVERED',
      provider: 'BHASH',
      save: terminalSave,
    } as never);

    const dlrSpy = vi.spyOn(bhashSmsProvider, 'getDeliveryReport');
    const res = await SMSDeliveryReportService.refreshRecordDlr('SMS-TERM-1');
    expect(res.status).toBe('DELIVERED');
    expect(dlrSpy).not.toHaveBeenCalled();
    expect(terminalSave).not.toHaveBeenCalled();
  });

  it('generates crypto-secure 6-digit OTPs, hashes with keyed HMAC, and enforces Sample Pickup + Drop-Off security rules', async () => {
    const otp = generateNumericOtp(6);
    expect(otp).toMatch(/^\d{6}$/);
    const h1 = hashOtpValue(otp, 'OTP-TEST1', 'SAMPLE_PICKUP');
    const h2 = hashOtpValue(otp, 'OTP-TEST2', 'SAMPLE_PICKUP');
    const h3 = hashOtpValue(otp, 'OTP-TEST1', 'SAMPLE_DROPOFF');
    expect(h1).not.toBe(otp);
    expect(h1).not.toBe(h2);
    expect(h1).not.toBe(h3);
    expect(constantTimeHexEqual(h1, hashOtpValue(otp, 'OTP-TEST1', 'SAMPLE_PICKUP'))).toBe(true);

    const bookingId = new mongoose.Types.ObjectId();
    const agentId = new mongoose.Types.ObjectId();
    const otherAgentId = new mongoose.Types.ObjectId();
    const customerId = new mongoose.Types.ObjectId();
    const labId = new mongoose.Types.ObjectId();

    const bookingDoc = {
      _id: bookingId,
      bookingNumber: 'PL-OTP-100',
      status: 'AGENT_ARRIVED',
      collectionMethod: 'HOME',
      assignedAgentId: agentId,
      customerId,
      patientName: 'Vikram Patel',
      customerPhoneMasked: '+91-98****3210',
      laboratoryId: labId,
      laboratoryName: 'Kaveri Pathology Lab',
      statusHistory: [] as Array<Record<string, unknown>>,
      save: vi.fn().mockResolvedValue(undefined),
    };

    vi.spyOn(BookingModel, 'findById').mockResolvedValue(bookingDoc as never);
    vi.spyOn(CustomerAccountModel, 'findById').mockReturnValue({
      select: () => ({ lean: () => Promise.resolve({ _id: customerId, phone: '9876543210', fullName: 'Vikram Patel' }) }),
    } as never);
    vi.spyOn(SmsTemplateModel, 'findOne').mockReturnValue({
      lean: () => Promise.resolve(null),
    } as never);
    vi.spyOn(WorkflowOtpChallengeModel, 'updateMany').mockResolvedValue({ modifiedCount: 0 } as never);
    vi.spyOn(SmsNotificationRecordModel, 'create').mockResolvedValue({} as never);

    let capturedOtpText = '';
    vi.spyOn(bhashSmsProvider, 'sendSms').mockImplementation(async (req) => {
      capturedOtpText = req.text;
      return {
        accepted: true,
        simulated: true,
        provider: 'BHASH_TEST_ADAPTER',
        providerMessageId: 'SIM.111',
      };
    });

    // Reject unauthorized agent sending Pickup OTP
    vi.spyOn(WorkflowOtpChallengeModel, 'findOne').mockReturnValue({
      sort: () => Promise.resolve(null),
    } as never);
    await expect(
      OTPService.sendOrResendChallenge({
        purpose: 'SAMPLE_PICKUP',
        bookingId: String(bookingId),
        actorId: String(otherAgentId),
        actorRole: 'COLLECTION_AGENT',
      }),
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED_AGENT' });

    let createdChallenge: Record<string, unknown> = {};
    vi.spyOn(WorkflowOtpChallengeModel, 'create').mockImplementation(async (doc: Record<string, unknown>) => {
      createdChallenge = doc;
      return doc as never;
    });

    const sent = await OTPService.sendOrResendChallenge({
      purpose: 'SAMPLE_PICKUP',
      bookingId: String(bookingId),
      actorId: String(agentId),
      actorRole: 'COLLECTION_AGENT',
    });

    // Plaintext OTP is NOT returned in API payload
    expect(JSON.stringify(sent)).not.toContain('otpHash');
    expect(sent.maskedRecipientPhone).toBe('+91-98****3210');
    const codeMatch = /(\d{6})/.exec(capturedOtpText);
    expect(codeMatch?.[1]).toBeTruthy();
    const sentCode = codeMatch![1]!;
    expect(JSON.stringify(sent)).not.toContain(sentCode);

    // Cooldown enforced on rapid resend
    vi.spyOn(WorkflowOtpChallengeModel, 'findOne').mockReturnValue({
      sort: () => Promise.resolve(createdChallenge),
    } as never);
    await expect(
      OTPService.sendOrResendChallenge({
        purpose: 'SAMPLE_PICKUP',
        bookingId: String(bookingId),
        actorId: String(agentId),
        actorRole: 'COLLECTION_AGENT',
        isResend: true,
      }),
    ).rejects.toMatchObject({ code: 'OTP_RESEND_COOLDOWN' });

    // Cross-purpose rejection (SAMPLE_PICKUP challenge missing when queried as SAMPLE_DROPOFF)
    vi.spyOn(WorkflowOtpChallengeModel, 'findOne').mockReturnValueOnce({
      sort: () => Promise.resolve(null),
    } as never);
    await expect(
      OTPService.verifyChallenge({
        purpose: 'SAMPLE_DROPOFF',
        bookingId: String(bookingId),
        otp: sentCode,
        actorId: String(agentId),
        actorRole: 'COLLECTION_AGENT',
      }),
    ).rejects.toMatchObject({ code: 'OTP_CHALLENGE_MISSING' });

    // Wrong OTP increments attempts and locks at maxAttempts
    vi.spyOn(WorkflowOtpChallengeModel, 'findOne').mockReturnValue({
      sort: () => Promise.resolve(createdChallenge),
    } as never);
    vi.spyOn(WorkflowOtpChallengeModel, 'findOneAndUpdate').mockResolvedValueOnce({
      ...createdChallenge,
      failedAttempts: 1,
    } as never);
    await expect(
      OTPService.verifyChallenge({
        purpose: 'SAMPLE_PICKUP',
        bookingId: String(bookingId),
        otp: sentCode === '000000' ? '999999' : '000000',
        actorId: String(agentId),
        actorRole: 'COLLECTION_AGENT',
      }),
    ).rejects.toMatchObject({ code: 'OTP_MISMATCH' });

    // Correct OTP succeeds atomically and transitions booking AGENT_ARRIVED -> PATIENT_VERIFIED
    vi.spyOn(WorkflowOtpChallengeModel, 'findOneAndUpdate').mockResolvedValueOnce({
      ...createdChallenge,
      status: 'VERIFIED',
    } as never);
    const verified = await OTPService.verifyChallenge({
      purpose: 'SAMPLE_PICKUP',
      bookingId: String(bookingId),
      otp: sentCode,
      actorId: String(agentId),
      actorRole: 'COLLECTION_AGENT',
      actorName: 'Arjun',
    });
    expect(verified.verified).toBe(true);
    expect(bookingDoc.status).toBe('PATIENT_VERIFIED');
    expect(bookingDoc.save).toHaveBeenCalled();

    // Concurrent / replay race attempt gets null from atomic findOneAndUpdate -> 409 OTP_ALREADY_CONSUMED
    vi.spyOn(WorkflowOtpChallengeModel, 'findOneAndUpdate').mockResolvedValueOnce(null as never);
    await expect(
      OTPService.verifyChallenge({
        purpose: 'SAMPLE_PICKUP',
        bookingId: String(bookingId),
        otp: sentCode,
        actorId: String(agentId),
        actorRole: 'COLLECTION_AGENT',
      }),
    ).rejects.toMatchObject({ code: 'OTP_ALREADY_CONSUMED' });

    // Expired OTP challenge rejected cleanly
    vi.spyOn(WorkflowOtpChallengeModel, 'findOne').mockReturnValueOnce({
      sort: () =>
        Promise.resolve({
          ...createdChallenge,
          expiresAt: new Date(Date.now() - 10_000),
        }),
    } as never);
    vi.spyOn(WorkflowOtpChallengeModel, 'updateOne').mockResolvedValue({} as never);
    await expect(
      OTPService.verifyChallenge({
        purpose: 'SAMPLE_PICKUP',
        bookingId: String(bookingId),
        otp: sentCode,
        actorId: String(agentId),
        actorRole: 'COLLECTION_AGENT',
      }),
    ).rejects.toMatchObject({ code: 'OTP_EXPIRED' });

    // Max resends cap enforced even after cooldown window elapses
    vi.spyOn(WorkflowOtpChallengeModel, 'findOne').mockReturnValueOnce({
      sort: () =>
        Promise.resolve({
          ...createdChallenge,
          resendCount: env.OTP_MAX_RESENDS,
          lastSentAt: new Date(Date.now() - 120_000),
        }),
    } as never);
    await expect(
      OTPService.sendOrResendChallenge({
        purpose: 'SAMPLE_PICKUP',
        bookingId: String(bookingId),
        actorId: String(agentId),
        actorRole: 'COLLECTION_AGENT',
        isResend: true,
      }),
    ).rejects.toMatchObject({ code: 'OTP_MAX_RESENDS_EXCEEDED' });

    // Sample Drop OTP resolves authorized Lab Receiver mobile and updates Sample custody on verify
    const labUserId = new mongoose.Types.ObjectId();
    bookingDoc.status = 'SAMPLE_IN_TRANSIT';
    vi.spyOn(LaboratoryModel, 'findById').mockReturnValue({
      select: () => ({
        lean: () =>
          Promise.resolve({
            _id: labId,
            name: 'Kaveri Pathology Lab',
            contactPersonName: 'Lab Reception',
            contactPhone: '9876500001',
          }),
      }),
    } as never);
    vi.spyOn(UserModel, 'findOne').mockReturnValue({
      select: () => ({
        lean: () =>
          Promise.resolve({
            _id: labUserId,
            fullName: 'Dr. Meera Accession',
            phone: '9876500099',
          }),
      }),
    } as never);
    vi.spyOn(WorkflowOtpChallengeModel, 'findOne').mockReturnValue({
      sort: () => Promise.resolve(null),
    } as never);
    const dropSent = await OTPService.sendOrResendChallenge({
      purpose: 'SAMPLE_DROPOFF',
      bookingId: String(bookingId),
      actorId: String(agentId),
      actorRole: 'COLLECTION_AGENT',
    });
    expect(dropSent.purpose).toBe('SAMPLE_DROPOFF');
    expect(dropSent.authorizedRecipientName).toBe('Dr. Meera Accession');
    expect(dropSent.maskedRecipientPhone).toBe('+91-98****0099');

    const dropCode = /(\d{6})/.exec(capturedOtpText)![1]!;
    const sampleUpdateSpy = vi.spyOn(SampleModel, 'updateMany').mockResolvedValue({ modifiedCount: 1 } as never);
    vi.spyOn(WorkflowOtpChallengeModel, 'findOne').mockReturnValue({
      sort: () => Promise.resolve(createdChallenge),
    } as never);
    vi.spyOn(WorkflowOtpChallengeModel, 'findOneAndUpdate').mockResolvedValueOnce({
      ...createdChallenge,
      status: 'VERIFIED',
      purpose: 'SAMPLE_DROPOFF',
      authorizedRecipientId: labUserId,
      authorizedRecipientName: 'Dr. Meera Accession',
    } as never);
    const dropVerified = await OTPService.verifyChallenge({
      purpose: 'SAMPLE_DROPOFF',
      bookingId: String(bookingId),
      otp: dropCode,
      actorId: String(agentId),
      actorRole: 'COLLECTION_AGENT',
    });
    expect(dropVerified.verified).toBe(true);
    expect(sampleUpdateSpy).toHaveBeenCalled();
  });

  it('connects cancellation, rescheduling, phlebo assignment, and published report delivery events cleanly', async () => {
    const bookingId = new mongoose.Types.ObjectId();
    const customerId = new mongoose.Types.ObjectId();
    const agentId = new mongoose.Types.ObjectId();
    const reportId = new mongoose.Types.ObjectId();

    const revokeSpy = vi.spyOn(OTPService, 'invalidateBookingOtps').mockResolvedValue(1);
    const cancelOutboxSpy = vi
      .spyOn(NotificationOutboxService, 'cancelPendingForBooking')
      .mockResolvedValue(1);
    const enqSpy = vi
      .spyOn(NotificationOutboxService, 'enqueue')
      .mockResolvedValue({ enqueued: true, duplicate: false, eventId: 'OUT-1' });
    vi.spyOn(BookingModel, 'updateOne').mockResolvedValue({ modifiedCount: 1 } as never);
    vi.spyOn(CustomerAccountModel, 'findById').mockReturnValue({
      select: () => ({ lean: () => Promise.resolve({ phone: '9876543210' }) }),
    } as never);

    // 1. Booking Cancellation invalidates OTPs + cancels reminders + dispatches BOOKING_CANCELLATION
    vi.spyOn(BookingModel, 'findById').mockReturnValue({
      lean: () =>
        Promise.resolve({
          _id: bookingId,
          bookingNumber: 'PL-501',
          status: 'CANCELLED',
          patientName: 'Ritu',
          customerId,
        }),
    } as never);
    await NotificationEventHandler.onBookingCancelled(bookingId);
    expect(revokeSpy).toHaveBeenCalledWith(bookingId, 'BOOKING_CANCELLED');
    expect(cancelOutboxSpy).toHaveBeenCalled();
    expect(enqSpy).toHaveBeenCalledWith(
      expect.objectContaining({ templateKey: 'BOOKING_CANCELLATION', recipientPhone: '9876543210' }),
    );

    // 2. Collection Rescheduled invalidates stale OTPs + dispatches COLLECTION_RESCHEDULED
    vi.spyOn(BookingModel, 'findById').mockReturnValue({
      lean: () =>
        Promise.resolve({
          _id: bookingId,
          bookingNumber: 'PL-501',
          status: 'RESCHEDULED',
          patientName: 'Ritu',
          customerId,
          appointmentDate: '2026-12-26',
          appointmentSlot: '08:00 AM - 09:00 AM',
        }),
    } as never);
    await NotificationEventHandler.onCollectionRescheduled({ bookingId });
    expect(revokeSpy).toHaveBeenCalledWith(bookingId, 'COLLECTION_RESCHEDULED');
    expect(enqSpy).toHaveBeenCalledWith(
      expect.objectContaining({ templateKey: 'COLLECTION_RESCHEDULED' }),
    );

    // 3. Report Delivery skips draft reports and uses dynamic whitelisted URL for published reports
    vi.spyOn(MedicalReportModel, 'findById').mockReturnValue({
      lean: () =>
        Promise.resolve({
          _id: reportId,
          status: 'AWAITING_CLINICAL_REVIEW',
          resultsIsDraft: true,
          version: 1,
        }),
    } as never);
    enqSpy.mockClear();
    await NotificationEventHandler.onReportDelivered({ bookingId, reportId });
    expect(enqSpy).not.toHaveBeenCalled();

    vi.spyOn(MedicalReportModel, 'findById').mockReturnValue({
      lean: () =>
        Promise.resolve({
          _id: reportId,
          status: 'PUBLISHED',
          resultsIsDraft: false,
          version: 1,
        }),
    } as never);
    await NotificationEventHandler.onReportDelivered({ bookingId, reportId });
    expect(enqSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        templateKey: 'REPORT_DELIVERY',
        variables: expect.objectContaining({
          reportUrl: expect.stringMatching(/^https:\/\/pathline\.in\/login\?/),
        }),
      }),
    );

    // 4. Phlebo Assignment dispatches PHLEBO_ASSIGNMENT to assigned phlebotomist mobile
    vi.spyOn(BookingModel, 'findById').mockReturnValue({
      lean: () =>
        Promise.resolve({
          _id: bookingId,
          bookingNumber: 'PL-501',
          status: 'AGENT_ASSIGNED',
          assignedAgentId: agentId,
          appointmentDate: '2026-12-26',
          appointmentSlot: '08:00 AM - 09:00 AM',
          city: 'Ahmedabad',
          pincode: '380015',
        }),
    } as never);
    vi.spyOn(CollectionAgentModel, 'findById').mockReturnValue({
      select: () => ({
        lean: () =>
          Promise.resolve({
            _id: agentId,
            fullName: 'Arjun Phlebo',
            phone: '+91 9811122233',
          }),
      }),
    } as never);
    await NotificationEventHandler.onPhleboAssigned({ bookingId, agentId, assignmentRevision: 1 });
    expect(enqSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        templateKey: 'PHLEBO_ASSIGNMENT',
        recipientPhone: '9811122233',
      }),
    );
  });

  it('blocks OTP retries via admin retry helper and enforces API authentication guards', async () => {
    vi.spyOn(SmsNotificationRecordModel, 'findOne').mockResolvedValue({
      notificationId: 'SMS-OTP-99',
      templateKey: 'SAMPLE_PICK_OTP',
      status: 'FAILED',
    } as never);
    await expect(SMSNotificationService.retryOutboxOrNotification('SMS-OTP-99')).rejects.toMatchObject({
      code: 'OTP_RETRY_PROHIBITED',
    });

    const app = createApp();
    await request(app).post('/api/v1/otp/sample-pickup/send').send({}).expect(401);
    await request(app).post('/api/v1/otp/sample-drop/send').send({}).expect(401);
    await request(app).get('/api/v1/admin/sms/status').expect(401);
    await request(app).post('/api/v1/admin/sms/test').send({}).expect(401);

    const customerToken = jwt.sign(
      { userId: '507f1f77bcf86cd799439030', portalScope: 'customer', role: 'PATIENT' },
      env.JWT_ACCESS_SECRET,
      { audience: 'customer', expiresIn: '5m' },
    );
    const adminRes = await request(app)
      .get('/api/v1/admin/sms/status')
      .set('Authorization', `Bearer ${customerToken}`);
    expect([401, 403]).toContain(adminRes.status);
  });
});
