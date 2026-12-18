import { AppError } from '../middleware/errorHandler.js';

export interface OtpProvider {
  submit(message: {
    phone: string;
    purpose: 'login' | 'register';
    code: string;
    signal: AbortSignal;
  }): Promise<{ accepted: boolean }>;
}

// No wire format or DLT template is assumed without the account's signed-off contract.
export const smartping: OtpProvider = {
  async submit() {
    throw new AppError('SMS verification is unavailable.', 503, 'OTP_PROVIDER_NOT_CONFIGURED');
  },
};
