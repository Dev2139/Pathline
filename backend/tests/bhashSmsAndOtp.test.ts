import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';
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
import {
  APPROVED_BHASH_TEMPLATE_IDS,
  APPROVED_BHASH_TEMPLATE_CONTENTS,
  SMSTemplateRegistry,
} from '../src/services/sms/SMSTemplateRegistry.js';
import { SMSTemplateRenderer } from '../src/services/sms/SMSTemplateRenderer.js';

describe('BHASH SMS & DLT Gateway Integration (All 8 Approved Templates)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('normalizes and masks Indian mobile numbers and protects secrets in validator summary', () => {
    expect(normalizeIndianMobile10('+91 9876543210')).toBe('9876543210');
    expect(normalizeIndianMobile10('09876543210')).toBe('9876543210');
    expect(normalizeIndianMobile10('0000000000')).toBeNull();
    expect(normalizeIndianMobile10('test9876543210')).toBeNull();
    expect(normalizeIndianMobile10('12345')).toBeNull();
    expect(maskIndianMobile('9876543210')).toBe('+91-98****3210');

    const summary = SMSConfigurationValidator.inspect();
    expect(summary.senderId).toBe('PATHLI');
    expect(summary.dltTmId).toBe('1002323364700339446');
    expect(summary.dltChainId).toBe('1715378390245865802');
    expect('password' in summary).toBe(false);
    expect(JSON.stringify(summary)).not.toContain(env.BHASH_PASSWORD || 'NONEXISTENT_SECRET_TOKEN');
  });

  it('stores all 8 approved BHASH DLT template IDs strictly as 19-digit strings and renders all 8 templates cleanly', () => {
    const all = SMSTemplateRegistry.getAllSync();
    expect(all).toHaveLength(8);

    // Ensure every 19-digit DLT ID is an exact opaque string (never rounded as JS Number)
    expect(SMSTemplateRegistry.getSync('SAMPLE_DROP_OTP').dltTemplateId).toBe('1777179748968523192');
    expect(SMSTemplateRegistry.getSync('SAMPLE_PICK_OTP').dltTemplateId).toBe('1777179751617492491');
    expect(SMSTemplateRegistry.getSync('REPORT_DELIVERY').dltTemplateId).toBe('1777179751625148888');
    expect(SMSTemplateRegistry.getSync('BOOKING_CANCELLATION').dltTemplateId).toBe('1777179751631838603');
    expect(SMSTemplateRegistry.getSync('COLLECTION_RESCHEDULED').dltTemplateId).toBe('1777179751641225286');
    expect(SMSTemplateRegistry.getSync('REPORT_REMINDER').dltTemplateId).toBe('1777179757674843182');
    expect(SMSTemplateRegistry.getSync('BOOKING_CONFIRMATION').dltTemplateId).toBe('1777179757720002951');
    expect(SMSTemplateRegistry.getSync('PHLEBO_ASSIGNMENT').dltTemplateId).toBe('1777179757761302504');
    for (const tpl of all) {
      expect(typeof tpl.dltTemplateId).toBe('string');
      expect(tpl.dltTemplateId).toBe(APPROVED_BHASH_TEMPLATE_IDS[tpl.key]);
      expect(tpl.approvedContent).toBe(APPROVED_BHASH_TEMPLATE_CONTENTS[tpl.key]);
      expect(tpl.bhashApproved).toBe(true);
    }

    // 1. SAMPLE_PICK_OTP ({{1}})
    const rPick = SMSTemplateRenderer.render(SMSTemplateRegistry.getSync('SAMPLE_PICK_OTP'), {
      patientName: 'Ramesh Verma',
      otpCode: '482910',
    });
    expect(rPick.renderedText).toBe(
      'Dear Ramesh Verma, Sample Pickup OTP: 482910. Share only after collection. Visit us www.pathline.in',
    );

    // 2. SAMPLE_DROP_OTP ({{1}})
    const rDrop = SMSTemplateRenderer.render(SMSTemplateRegistry.getSync('SAMPLE_DROP_OTP'), {
      receiverName: 'Suresh Lab',
      otpCode: '739104',
    });
    expect(rDrop.renderedText).toBe(
      'Dear Suresh Lab, your Sample receiving OTP is 739104 Share it with the assigned phlebo only after sample receipt. Visit www.pathline.in',
    );

    // 3. REPORT_DELIVERY ({#alp#}, {#alp#}, {#urg#})
    const rDelivery = SMSTemplateRenderer.render(SMSTemplateRegistry.getSync('REPORT_DELIVERY'), {
      patientName: 'Asha Nair',
      reportReference: 'RPT-2026-101 (CBC + Lipid)',
      reportUrl: 'https://pathline.in/login?next=report&ref=PL-100',
    });
    expect(rDelivery.renderedText).toBe(
      'Dear Asha Nair, reports for RPT-2026-101 (CBC + Lipid) are ready. View/download: https://pathline.in/login?next=report&ref=PL-100 | Visit us www.pathline.in',
    );

    // 4. BOOKING_CANCELLATION
    const rCancel = SMSTemplateRenderer.render(SMSTemplateRegistry.getSync('BOOKING_CANCELLATION'), {
      patientName: 'Asha Nair',
    });
    expect(rCancel.renderedText).toBe(
      'Dear Asha Nair, your booking is cancelled. Refund, if applicable, will be processed within 24 hrs as per policy. Visit us www.pathline.in',
    );

    // 5. COLLECTION_RESCHEDULED
    const rResched = SMSTemplateRenderer.render(
      SMSTemplateRegistry.getSync('COLLECTION_RESCHEDULED'),
      {
        patientName: 'Asha Nair',
        bookingNumber: 'PL-2026-100',
        appointmentDate: '2026-12-27',
        appointmentSlot: '08:00 AM - 09:00 AM',
      },
    );
    expect(rResched.renderedText).toBe(
      'Dear Asha Nair, booking PL-2026-100 rescheduled to 2026-12-27 at 08:00 AM - 09:00 AM. Visit www.pathline.in',
    );

    // 6. REPORT_REMINDER (preserves %27 in registry text)
    const rReminder = SMSTemplateRenderer.render(SMSTemplateRegistry.getSync('REPORT_REMINDER'), {
      patientName: 'Asha Nair',
      bookingNumber: 'PL-2026-100',
    });
    expect(rReminder.renderedText).toBe(
      'Dear Asha Nair, your reports for booking PL-2026-100 are under processing. We%27ll notify you when ready. Visit www.pathline.in',
    );

    // 7. BOOKING_CONFIRMATION (amountInr {{1}})
    const rConfirm = SMSTemplateRenderer.render(
      SMSTemplateRegistry.getSync('BOOKING_CONFIRMATION'),
      {
        patientName: 'Asha Nair',
        bookingNumber: 'PL-2026-100',
        bookingDescription: 'Comprehensive Health Package',
        amountInr: '449',
      },
    );
    expect(rConfirm.renderedText).toBe(
      'Dear Asha Nair, your booking PL-2026-100 for Comprehensive Health Package is confirmed. Amount: Rs. 449. Thanks for choosing us. Visit us www.pathline.in',
    );

    // 8. PHLEBO_ASSIGNMENT (preserves exact leading extra brace "{", validates 2 {#cbn#} phone vars, 9 vars total)
    const phleboTpl = SMSTemplateRegistry.getSync('PHLEBO_ASSIGNMENT');
    expect(phleboTpl.discrepancyNotes.length).toBeGreaterThan(0);
    const rAssign = SMSTemplateRenderer.render(phleboTpl, {
      phleboName: 'Arjun Patel',
      bookingNumber: 'PL-2026-100',
      patientName: 'Asha Nair',
      patientMobile: '+91 9876543210',
      pickupAddress: '204 Satellite Rd, Ahmedabad 380015',
      pickupTime: '2026-12-27 07:30 AM',
      dropLocation: 'Kaveri Pathology Lab',
      labAddress: 'CG Road, Ahmedabad',
      labContact: '9825011223',
    });
    expect(rAssign.renderedText).toBe(
      'Dear {Arjun Patel, new sample collection assigned. Booking ID: PL-2026-100 Patient: Asha Nair Mobile: 9876543210 Pickup Address: 204 Satellite Rd, Ahmedabad 380015 Pickup Time: 2026-12-27 07:30 AM Drop Location: Kaveri Pathology Lab Lab Address: CG Road, Ahmedabad Lab Contact: 9825011223 Visit us on www.pathline.in',
    );
  });

  it('rejects invalid variable types, invalid {#cbn#} phones, missing variables, and non-whitelisted {#urg#} URLs', () => {
    const pickTpl = SMSTemplateRegistry.getSync('SAMPLE_PICK_OTP');
    expect(() =>
      SMSTemplateRenderer.render(pickTpl, { patientName: 'Ramesh', otpCode: 'ABCDEF' }),
    ).toThrow(/numeric/);
    expect(() =>
      SMSTemplateRenderer.render(pickTpl, { patientName: '', otpCode: '123456' }),
    ).toThrow(/Missing required/);

    const deliveryTpl = SMSTemplateRegistry.getSync('REPORT_DELIVERY');
    expect(() =>
      SMSTemplateRenderer.render(deliveryTpl, {
        patientName: 'Ramesh',
        reportReference: 'RPT-100',
        reportUrl: 'https://evil-phishing.example.com/report',
      }),
    ).toThrow(/approved Pathline domain/);

    const assignTpl = SMSTemplateRegistry.getSync('PHLEBO_ASSIGNMENT');
    expect(() =>
      SMSTemplateRenderer.render(assignTpl, {
        phleboName: 'Arjun',
        bookingNumber: 'PL-100',
        patientName: 'Ramesh',
        patientMobile: '12345',
        pickupAddress: 'Addr',
        pickupTime: 'Time',
        dropLocation: 'Lab',
        labAddress: 'Lab Addr',
        labContact: '9825011223',
      }),
    ).toThrow(/10-digit Indian phone number/);
  });

  it('enforces restricted routing and encodes the documented BHASH query once', async () => {
    const settings = {
      SMS_ENABLED: true, SMS_TEST_MODE: true, SMS_TEST_ALLOWED_PHONES: '9000000012',
      BHASH_SMS_API_URL: 'https://gateway.invalid/api/sendmsg.php',
      BHASH_PASSWORD: 'fixture&value', DLT_PE_ID: 'fixture',
    };
    const original = { ...env };
    try {
      Object.assign(env, settings);
      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('S.fixture'));
      const request = {
        phone10: '+91 9000000012', senderId: 'PATHLI', text: 'We%27ll & +',
        templateKey: 'REPORT_REMINDER' as const, idempotencyKey: 'test',
        dltTemplateId: APPROVED_BHASH_TEMPLATE_IDS.REPORT_REMINDER,
      };
      for (const change of [{ senderId: 'OTHER' }, { phone10: '9000000013' }, { dltTemplateId: '0' }]) {
        expect((await bhashSmsProvider.sendSms({ ...request, ...change })).accepted).toBe(false);
      }
      expect(fetchSpy).not.toHaveBeenCalled();
      expect((await bhashSmsProvider.sendSms(request)).accepted).toBe(true);
      const [url, options] = fetchSpy.mock.calls[0];
      const query = new URL(String(url)).searchParams;
      expect(options?.redirect).toBe('error');
      expect([...query.keys()]).toEqual(['user', 'pass', 'sender', 'phone', 'text', 'priority', 'stype']);
      expect(query.get('phone')).toBe('9000000012');
      expect(query.get('sender')).toBe('PATHLI');
      expect(query.get('text')).toBe("We'll & +");
    } finally {
      Object.assign(env, original);
      if (!('BHASH_PASSWORD' in original)) delete env.BHASH_PASSWORD;
    }
  });

  it('parses BHASH gateway send and delivery report responses accurately (including UNDELIVERED before delivered check)', () => {
    expect(mapBhashDlrStatus('OK').isTerminal).toBe(false);
    expect(parseBhashSendResponse('OK').accepted).toBe(false);
    expect(parseBhashSendResponse('S.id extra').accepted).toBe(false);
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

  it('prevents duplicate outbox enqueues and stops checking terminal delivery reports', async () => {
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
      variables: {
        patientName: 'Asha',
        bookingNumber: 'PL-2026-001',
        bookingDescription: 'Full Body Checkup',
        amountInr: '999',
      },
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
      variables: {
        patientName: 'Asha',
        bookingNumber: 'PL-2026-001',
        bookingDescription: 'Full Body Checkup',
        amountInr: '999',
      },
      idempotencyKey: 'confirm:PL-2026-001',
    });
    expect(dup.enqueued).toBe(false);
    expect(dup.duplicate).toBe(true);

    const terminalSave = vi.fn().mockResolvedValue(undefined);
    vi.spyOn(SmsNotificationRecordModel, 'findOne').mockResolvedValue({
      notificationId: 'SMS-TERM-1',
      status: 'DELIVERED',
      dlrRawStatus: 'DELIVERED',
      provider: 'BHASH',
      save: terminalSave,
    } as never);

    const dlrSpy = vi.spyOn(bhashSmsProvider, 'getDeliveryReport');
    const dlrRes = await SMSDeliveryReportService.refreshRecordDlr('SMS-TERM-1');
    expect(dlrRes.status).toBe('DELIVERED');
    expect(dlrSpy).not.toHaveBeenCalled();
    expect(terminalSave).not.toHaveBeenCalled();
  });

  it('generates crypto-secure 6-digit OTPs, hashes with keyed HMAC, and enforces Sample Pickup + Drop-Off security rules', async () => {
    const routing = env.LAB_DROP_OTP_TEST_MODE;
    onTestFinished(() => { env.LAB_DROP_OTP_TEST_MODE = routing; });
    env.LAB_DROP_OTP_TEST_MODE = false;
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

    vi.spyOn(mongoose.connection,'transaction').mockImplementation(async callback=>callback({} as never));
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
      select: () => ({
        lean: () =>
          Promise.resolve({ _id: customerId, phone: '9876543210', fullName: 'Vikram Patel' }),
      }),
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
        simulated: false,
        provider: 'BHASH',
        providerMessageId: 'SIM.111',
      };
    });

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
    vi.spyOn(WorkflowOtpChallengeModel, 'create').mockImplementation(
      async (doc: Record<string, unknown>) => {
        createdChallenge = doc;
        return doc as never;
      },
    );

    vi.mocked(bhashSmsProvider.sendSms).mockResolvedValueOnce({
      provider: 'BHASH', accepted: false, simulated: false, errorCode: 'SMS_CONFIG_INCOMPLETE',
    });
    await expect(OTPService.sendOrResendChallenge({
      purpose: 'SAMPLE_PICKUP', bookingId: String(bookingId), actorId: String(agentId),
      actorRole: 'COLLECTION_AGENT',
    })).rejects.toMatchObject({ code: 'SMS_CONFIG_INCOMPLETE' });
    expect(WorkflowOtpChallengeModel.create).not.toHaveBeenCalled();
    expect(WorkflowOtpChallengeModel.updateMany).not.toHaveBeenCalled();

    const sent = await OTPService.sendOrResendChallenge({
      purpose: 'SAMPLE_PICKUP',
      bookingId: String(bookingId),
      actorId: String(agentId),
      actorRole: 'COLLECTION_AGENT',
    });

    expect(JSON.stringify(sent)).not.toContain('otpHash');
    expect(sent.maskedRecipientPhone).toBe('+91-98****3210');
    const sentCode = /(\d{6})/.exec(capturedOtpText)![1]!;
    expect(JSON.stringify(sent)).not.toContain(sentCode);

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

    const labUserId = new mongoose.Types.ObjectId();
    Object.assign(bookingDoc, { dedicatedAgentUserId: agentId });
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
    const specimen = {_id:new mongoose.Types.ObjectId(), laboratoryId:labId, collectedByAgentId:agentId,
      status:'IN_TRANSIT',custodyEvents:[],save:vi.fn()};
    vi.spyOn(SampleModel,'findOne').mockReturnValue({
      sort:()=>({select:()=>({lean:async()=>specimen})}),session:async()=>specimen,
    } as never);

    const dropSent = await OTPService.sendOrResendChallenge({
      purpose: 'SAMPLE_DROPOFF',
      bookingId: String(bookingId),
      actorId: String(agentId),
      actorRole: 'COLLECTION_AGENT',
    });
    expect(dropSent.purpose).toBe('SAMPLE_DROPOFF');
    expect(dropSent.authorizedRecipientName).toBe('Dr. Meera Accession');

    const dropCode = /(\d{6})/.exec(capturedOtpText)![1]!;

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
    expect(specimen.save).toHaveBeenCalled();
  });

  it('connects all 6 non-OTP workflows to authoritative DB variables and enforces processing-only reminders', async () => {
    const bookingId = new mongoose.Types.ObjectId();
    const customerId = new mongoose.Types.ObjectId();
    const agentId = new mongoose.Types.ObjectId();
    const labId = new mongoose.Types.ObjectId();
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

    // 1. BOOKING_CONFIRMATION (authoritative DB description + INR amount)
    vi.spyOn(BookingModel, 'findById').mockReturnValue({
      lean: () =>
        Promise.resolve({
          _id: bookingId,
          bookingNumber: 'PL-501',
          status: 'CONFIRMED',
          patientName: 'Ritu',
          customerId,
          testsSummary: ['HbA1c', 'Lipid Profile'],
          totalPaise: 79900,
        }),
    } as never);
    await NotificationEventHandler.onBookingConfirmed(bookingId);
    expect(enqSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        templateKey: 'BOOKING_CONFIRMATION',
        variables: {
          patientName: 'Ritu',
          bookingNumber: 'PL-501',
          bookingDescription: 'HbA1c, Lipid Profile',
          amountInr: '799',
        },
      }),
    );

    // 2. BOOKING_CANCELLATION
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
      expect.objectContaining({
        templateKey: 'BOOKING_CANCELLATION',
        variables: { patientName: 'Ritu' },
      }),
    );

    // 3. COLLECTION_RESCHEDULED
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
      expect.objectContaining({
        templateKey: 'COLLECTION_RESCHEDULED',
        variables: {
          patientName: 'Ritu',
          bookingNumber: 'PL-501',
          appointmentDate: '2026-12-26',
          appointmentSlot: '08:00 AM - 09:00 AM',
        },
      }),
    );

    // 4. REPORT_DELIVERY (skips draft; triggers only when PUBLISHED)
    vi.spyOn(MedicalReportModel, 'findById').mockReturnValue({
      lean: () =>
        Promise.resolve({
          _id: reportId,
          reportNumber: 'RPT-501',
          testName: 'Thyroid Profile',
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
          reportNumber: 'RPT-501',
          testName: 'Thyroid Profile',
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
          patientName: 'Ritu',
          reportReference: 'RPT-501 (Thyroid Profile)',
          reportUrl: expect.stringMatching(/^https:\/\/pathline\.in\/login\?/),
        }),
      }),
    );

    // 5. PHLEBO_ASSIGNMENT (all 9 authoritative DB fields)
    vi.spyOn(BookingModel, 'findById').mockReturnValue({
      lean: () =>
        Promise.resolve({
          _id: bookingId,
          bookingNumber: 'PL-501',
          status: 'AGENT_ASSIGNED',
          assignedAgentId: agentId,
          patientName: 'Ritu',
          customerId,
          addressSummary: '101 Prahlad Nagar',
          appointmentDate: '2026-12-26',
          appointmentSlot: '08:00 AM - 09:00 AM',
          city: 'Ahmedabad',
          pincode: '380015',
          laboratoryId: labId,
          laboratoryName: 'Kaveri Lab',
        }),
    } as never);
    vi.spyOn(CollectionAgentModel, 'findById').mockReturnValue({
      select: () => ({
        lean: () => Promise.resolve({ _id: agentId, fullName: 'Arjun Phlebo', phone: '+91 9811122233' }),
      }),
    } as never);
    vi.spyOn(LaboratoryModel, 'findById').mockReturnValue({
      select: () => ({
        lean: () =>
          Promise.resolve({
            _id: labId,
            name: 'Kaveri Lab',
            address: 'SG Highway, Ahmedabad',
            city: 'Ahmedabad',
            contactPhone: '9825011223',
          }),
      }),
    } as never);
    await NotificationEventHandler.onPhleboAssigned({ bookingId, agentId, assignmentRevision: 1 });
    expect(enqSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        templateKey: 'PHLEBO_ASSIGNMENT',
        recipientPhone: '9811122233',
        variables: expect.objectContaining({
          phleboName: 'Arjun Phlebo',
          bookingNumber: 'PL-501',
          patientName: 'Ritu',
          patientMobile: '9876543210',
          dropLocation: 'Kaveri Lab',
          labAddress: 'SG Highway, Ahmedabad',
          labContact: '9825011223',
        }),
      }),
    );

    // 6. REPORT_REMINDER skips already-released/approved reports and queues for PROCESSING reports
    enqSpy.mockClear();
    vi.spyOn(BookingModel, 'find').mockReturnValue({
      sort: () => ({
        limit: () => ({
          lean: () =>
            Promise.resolve([
              { _id: bookingId, bookingNumber: 'PL-REL', patientName: 'Done', customerId },
              { _id: new mongoose.Types.ObjectId(), bookingNumber: 'PL-PROC', patientName: 'Waiting', customerId },
            ]),
        }),
      }),
    } as never);
    vi.spyOn(MedicalReportModel, 'findOne')
      .mockReturnValueOnce({ select: () => ({ lean: () => Promise.resolve({ status: 'PUBLISHED' }) }) } as never)
      .mockReturnValueOnce({ select: () => ({ lean: () => Promise.resolve({ status: 'PROCESSING' }) }) } as never);
    const remStats = await NotificationEventHandler.processDueReportReminders(10);
    expect(remStats.queued).toBe(1);
    expect(enqSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        templateKey: 'REPORT_REMINDER',
        variables: { patientName: 'Waiting', bookingNumber: 'PL-PROC' },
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
