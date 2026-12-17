import 'dotenv/config';
import { z } from 'zod';

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'staging', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(5000),
    BRAND_NAME: z.string().min(1).default('[BRAND_NAME]'),
    MONGO_URI: z.string().min(1).default('mongodb://localhost:27017/pathline_dev?replicaSet=rs0'),
    REDIS_URL: z.string().min(1).default('redis://localhost:6379'),
    JWT_ACCESS_SECRET: z.string().min(16).default('dev-only-access-secret-key-change-me'),
    JWT_REFRESH_SECRET: z.string().min(16).default('dev-only-refresh-secret-key-change-me'),
    OTP_DEMO_MODE: z
      .enum(['true', 'false'])
      .default(
        process.env.NODE_ENV === 'production' || process.env.NODE_ENV === 'test' ? 'false' : 'true',
      )
      .transform((value) => value === 'true'),
    OTP_DEMO_PHONE: z.literal('0000000000').default('0000000000'),
    OTP_TEST_MODE: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    OTP_TEST_CODE: z
      .string()
      .regex(/^\d{6}$/)
      .default('123456'),
    OTP_TEST_ALLOWED_PHONES: z.string().default(''),
    OTP_PROVIDER_URL: z.string().url().optional(),
    OTP_PROVIDER_API_KEY: z.string().optional(),
    COLLECTION_PIN_ENCRYPTION_KEY: z.string().min(32).optional(),
    PAY_AT_COLLECTION_ENABLED: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    CORS_ORIGINS: z
      .string()
      .default(
        'http://localhost:3000,http://localhost:3001,http://localhost:3002,http://localhost:3003,http://localhost:3004,http://127.0.0.1:3000,http://127.0.0.1:3001,http://127.0.0.1:3002,http://127.0.0.1:3003,http://127.0.0.1:3004,https://pathline.in,https://www.pathline.in,https://pathlinediagnostics.com,https://www.pathlinediagnostics.com,https://pathlinecustomer.netlify.app',
      ),
  })
  .superRefine((config, context) => {
    const allowedTestPhones = config.OTP_TEST_ALLOWED_PHONES.split(',')
      .map((phone) => phone.trim())
      .filter(Boolean);

    if (config.OTP_TEST_MODE && config.NODE_ENV === 'production') {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['OTP_TEST_MODE'],
        message: 'OTP test mode cannot be enabled in production.',
      });
    }
    if (config.OTP_DEMO_MODE && config.NODE_ENV === 'production') {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['OTP_DEMO_MODE'],
        message: 'OTP demo mode cannot be enabled in production.',
      });
    }
    if (config.OTP_TEST_MODE && allowedTestPhones.length === 0) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['OTP_TEST_ALLOWED_PHONES'],
        message: 'At least one approved test phone is required when OTP test mode is enabled.',
      });
    }
    if (allowedTestPhones.some((phone) => !/^[6-9]\d{9}$/.test(phone))) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['OTP_TEST_ALLOWED_PHONES'],
        message: 'Approved test phones must be comma-separated 10-digit Indian mobile numbers.',
      });
    }
    if (config.OTP_PROVIDER_API_KEY && !config.OTP_PROVIDER_URL) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['OTP_PROVIDER_URL'],
        message: 'OTP_PROVIDER_URL is required when OTP_PROVIDER_API_KEY is configured.',
      });
    }
  });

export type EnvConfig = z.infer<typeof envSchema>;

export const env: EnvConfig = envSchema.parse(process.env);
