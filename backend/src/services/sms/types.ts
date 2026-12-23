import type {
  DltMappingStatus,
  DltTemplateKey,
  ISmsTemplateVariableDef,
  SmsNotificationStatus,
} from '../../models/SmsNotification.js';

export type SmsOperatingMode = 'DEVELOPMENT_MOCK' | 'STAGING_RESTRICTED' | 'PRODUCTION_LIVE';

export interface SmsTemplateDefinition {
  key: DltTemplateKey;
  dltTemplateName: string;
  dltTemplateId: string;
  approvedContent: string;
  bhashApproved: boolean;
  discrepancyNotes: string[];
  senderId: string;
  category: 'Health';
  templateType: 'Service Implicit';
  variables: ISmsTemplateVariableDef[];
  recipientRole: 'PHLEBOTOMIST' | 'PATIENT' | 'LAB_RECEIVER';
  businessEvent: string;
  hasExactApprovedContent: boolean;
  enabled: boolean;
  providerMappingStatus: DltMappingStatus;
}

export interface RenderedSmsTemplate {
  templateKey: DltTemplateKey;
  dltTemplateName: string;
  dltTemplateId: string;
  senderId: string;
  renderedText: string;
  containsOtp: boolean;
  isSimulatedFallbackContent: boolean;
  missingRequirements: string[];
}

export interface SendSmsRequest {
  phone10: string;
  text: string;
  senderId: string;
  dltTemplateId?: string;
  templateKey: DltTemplateKey;
  idempotencyKey: string;
  isTest?: boolean;
}

export interface ProviderSendResult {
  accepted: boolean;
  simulated: boolean;
  provider: 'BHASH' | 'BHASH_TEST_ADAPTER';
  providerMessageId?: string;
  rawStatus?: string;
  ambiguousTimeout?: boolean;
  permanentFailure?: boolean;
  errorCode?: string;
  errorMessage?: string;
}

export interface ProviderBalanceResult {
  available: boolean;
  simulated: boolean;
  credits?: number;
  rawResponse?: string;
  checkedAt: string;
  errorCode?: string;
  errorMessage?: string;
}

export interface ProviderSenderIdsResult {
  available: boolean;
  simulated: boolean;
  senderIds: string[];
  containsApprovedSender: boolean;
  checkedAt: string;
  errorCode?: string;
  errorMessage?: string;
}

export interface ProviderDlrResult {
  queried: boolean;
  simulated: boolean;
  internalStatus: SmsNotificationStatus;
  rawStatus: string;
  isTerminal: boolean;
  deliveredAt?: Date;
  errorCode?: string;
  errorMessage?: string;
}

export interface SMSProvider {
  readonly name: 'BHASH';
  sendSms(input: SendSmsRequest): Promise<ProviderSendResult>;
  checkBalance(): Promise<ProviderBalanceResult>;
  getSenderIds(): Promise<ProviderSenderIdsResult>;
  getDeliveryReport(input: {
    providerMessageId: string;
    phone10: string;
    msgtype?: 'ndnd' | 'dnd';
  }): Promise<ProviderDlrResult>;
}
