import 'dotenv/config';
import { z } from 'zod';
import { normalizeIndianMobile10 } from '../utils/indianMobile.js';

const isServerlessRuntime = Boolean(process.env.VERCEL);
// Vercel/production deployments should use the real gateway when its validated
// credentials are present. Local development and test environments stay mocked.
const defaultsToLiveSms = isServerlessRuntime || process.env.NODE_ENV === 'production';

// An invalid optional test route must never prevent the API from starting.
const dropFlag = z.string().trim().toLowerCase().pipe(z.enum(['true','false'])).default('false');
const dropSettings = z.object({
  LAB_DROP_OTP_TEST_MODE: dropFlag,
  LAB_DROP_OTP_TEST_ALL_LABS: dropFlag,
  LAB_DROP_OTP_TEST_UNTIL: z.string().trim().datetime({ offset: true }).refine(
    value => Number.isFinite(Date.parse(value)),
  ).or(z.literal('')).default(''),
  LAB_DROP_OTP_TEST_MOBILE: z.string().trim().default('').transform(value => {
    const mobile = normalizeIndianMobile10(value);
    return mobile ? '+91' + mobile : '';
  }),
}).superRefine((config, context) => {
  if (config.LAB_DROP_OTP_TEST_MODE === 'true' && !config.LAB_DROP_OTP_TEST_MOBILE) {
    context.addIssue({code:z.ZodIssueCode.custom,path:['LAB_DROP_OTP_TEST_MOBILE'],message:'Invalid test receiver.'});
  }
});

export function readDropSettings(source: NodeJS.ProcessEnv) {
  const input = Object.fromEntries(Object.entries(source)
    .filter(([key]) => key.startsWith('LAB_DROP_OTP_TEST_'))
    .map(([key, value]) => [key, value?.trim().replace(/^(['"])(.*)\1$/, '$2')]));
  const result = dropSettings.safeParse(input);
  if (!result.success) {
    console.error('[pathline-api] Lab OTP test routing disabled', {
      fields: [...new Set(result.error.issues.map(issue => issue.path.join('.')))],
    });
  }
  const settings = result.success ? result.data : dropSettings.parse({});
  return {
    ...settings,
    LAB_DROP_OTP_TEST_INVALID: !result.success,
    LAB_DROP_OTP_TEST_MODE: settings.LAB_DROP_OTP_TEST_MODE === 'true',
    LAB_DROP_OTP_TEST_ALL_LABS: settings.LAB_DROP_OTP_TEST_ALL_LABS === 'true',
  };
}

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'staging', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(5000),
    BRAND_NAME: z.string().min(1).default('[BRAND_NAME]'),
    MONGO_URI: z.string().min(1).default('mongodb://localhost:27017/pathline_dev?replicaSet=rs0'),
    MONGO_MAX_POOL_SIZE: z.coerce
      .number()
      .int()
      .min(1)
      .max(50)
      .default(isServerlessRuntime ? 5 : 10),
    MONGO_MIN_POOL_SIZE: z.coerce.number().int().min(0).max(20).default(0),
    MONGO_MAX_IDLE_TIME_MS: z.coerce
      .number()
      .int()
      .min(1000)
      .max(600000)
      .default(isServerlessRuntime ? 30000 : 60000),
    MONGO_SERVER_SELECTION_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).default(10000),
    MONGO_WAIT_QUEUE_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).default(10000),
    MONGO_CONNECT_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).default(10000),
    MONGO_APP_NAME: z
      .string()
      .trim()
      .min(1)
      .max(64)
      .default(isServerlessRuntime ? 'pathline-serverless' : 'pathline-backend'),
    MONGO_SLOW_QUERY_MS: z.coerce.number().int().min(50).max(30000).default(250),
    MONGO_MAX_CONNECT_RETRIES: z.coerce
      .number()
      .int()
      .min(1)
      .max(10)
      .default(isServerlessRuntime ? 1 : 3),
    REDIS_URL: z.string().min(1).default('redis://localhost:6379'),
    JWT_ACCESS_SECRET: z.string().min(16).default('dev-only-access-secret-key-change-me'),
    JWT_REFRESH_SECRET: z.string().min(16).default('dev-only-refresh-secret-key-change-me'),
    SMS_PROVIDER: z.enum(['smartping', 'bhash']).default('bhash'),
    SMS_ENABLED: z
      .enum(['true', 'false'])
      .default(defaultsToLiveSms ? 'true' : 'false')
      .transform((value) => value === 'true'),
    SMS_TEST_MODE: z
      .enum(['true', 'false'])
      .default(defaultsToLiveSms ? 'false' : 'true')
      .transform((value) => value === 'true'),
    SMS_TEST_ALLOWED_PHONES: z.string().default(''),
    BHASH_USERNAME: z.string().trim().default('PathlineTran'),
    BHASH_PASSWORD: z.string().optional(),
    BHASH_SENDER_ID: z.string().trim().default('PATHLI'),
    BHASH_SMS_API_URL: z.string().trim().default(''),
    BHASH_BALANCE_API_URL: z.string().trim().default(''),
    BHASH_DELIVERY_REPORT_API_URL: z.string().trim().default(''),
    BHASH_SENDER_IDS_API_URL: z.string().trim().default(''),
    BHASH_PRIORITY: z.enum(['ndnd', 'dnd', '']).default('ndnd'),
    BHASH_SMS_TYPE: z.enum(['normal', 'flash', 'unicode']).default('normal'),
    DLT_PE_ID: z.string().trim().default(''),
    DLT_TM_ID: z.string().trim().default('1002323364700339446'),
    DLT_CHAIN_ID: z.string().trim().default('1715378390245865802'),
    DLT_TEMPLATE_PHLEBO_ASSIGNMENT: z.string().trim().default('1777179757761302504'),
    DLT_TEMPLATE_BOOKING_CONFIRMATION: z.string().trim().default('1777179757720002951'),
    DLT_TEMPLATE_REPORT_REMINDER: z.string().trim().default('1777179757674843182'),
    DLT_TEMPLATE_SAMPLE_PICK_OTP: z.string().trim().default('1777179751617492491'),
    DLT_TEMPLATE_REPORT_DELIVERY: z.string().trim().default('1777179751625148888'),
    DLT_TEMPLATE_BOOKING_CANCELLATION: z.string().trim().default('1777179751631838603'),
    DLT_TEMPLATE_COLLECTION_RESCHEDULED: z.string().trim().default('1777179751641225286'),
    DLT_TEMPLATE_SAMPLE_DROP_OTP: z.string().trim().default('1777179748968523192'),
    DLT_TEMPLATE_SIGNUP_OTP: z.string().trim().default('1777179803123926550'),
    DLT_TEMPLATE_SIGNIN_OTP: z.string().trim().default('1777179803129637106'),
    DLT_TEMPLATE_FORGOT_PASSWORD_OTP: z.string().trim().default('1777179803134834373'),
    DLT_CONTENT_PHLEBO_ASSIGNMENT: z
      .string()
      .trim()
      .default(
        'Dear {{#alp#}, new sample collection assigned. Booking ID: {#alp#} Patient: {#alp#} Mobile: {#cbn#} Pickup Address: {#alp#} Pickup Time: {#alp#} Drop Location: {#alp#} Lab Address: {#alp#} Lab Contact: {#cbn#} Visit us on www.pathline.in',
      ),
    DLT_CONTENT_BOOKING_CONFIRMATION: z
      .string()
      .trim()
      .default(
        'Dear {#alp#}, your booking {#alp#} for {#alp#} is confirmed. Amount: Rs. {{1}}. Thanks for choosing us. Visit us www.pathline.in',
      ),
    DLT_CONTENT_REPORT_REMINDER: z
      .string()
      .trim()
      .default(
        'Dear {#alp#}, your reports for booking {#alp#} are under processing. We%27ll notify you when ready. Visit www.pathline.in',
      ),
    DLT_CONTENT_SAMPLE_PICK_OTP: z
      .string()
      .trim()
      .default(
        'Dear {#alp#}, Sample Pickup OTP: {{1}}. Share only after collection. Visit us www.pathline.in',
      ),
    DLT_CONTENT_REPORT_DELIVERY: z
      .string()
      .trim()
      .default(
        'Dear {#alp#}, reports for {#alp#} are ready. View/download: {#urg#} | Visit us www.pathline.in',
      ),
    DLT_CONTENT_BOOKING_CANCELLATION: z
      .string()
      .trim()
      .default(
        'Dear {#alp#}, your booking is cancelled. Refund, if applicable, will be processed within 24 hrs as per policy. Visit us www.pathline.in',
      ),
    DLT_CONTENT_COLLECTION_RESCHEDULED: z
      .string()
      .trim()
      .default(
        'Dear {#alp#}, booking {#alp#} rescheduled to {#alp#} at {#alp#}. Visit www.pathline.in',
      ),
    DLT_CONTENT_SAMPLE_DROP_OTP: z
      .string()
      .trim()
      .default(
        'Dear {#alp#}, your Sample receiving OTP is {{1}} Share it with the assigned phlebo only after sample receipt. Visit www.pathline.in',
      ),
    DLT_CONTENT_SIGNUP_OTP: z
      .string()
      .trim()
      .default(
        'Dear User, Your OTP for registration on PATHLINE DIAGNOSTIC LAB is {{1}}. This OTP is valid for 5 minutes. Visit www.pathline.in',
      ),
    DLT_CONTENT_SIGNIN_OTP: z
      .string()
      .trim()
      .default(
        'Your login OTP is {{1}}. Valid for 5 minutes. Visit www.pathline.in',
      ),
    DLT_CONTENT_FORGOT_PASSWORD_OTP: z
      .string()
      .trim()
      .default(
        'Dear User, Your OTP to reset your Pathline Diagnostic Lab account password is {{1}}. This OTP is valid for 5 minutes. visit www.pathline.in',
      ),
    OTP_HASH_SECRET: z.string().min(32).optional(),
    OTP_LENGTH: z.coerce.number().int().min(4).max(8).default(6),
    OTP_EXPIRY_SECONDS: z.coerce.number().int().min(300).max(900).default(600),
    OTP_RESEND_COOLDOWN_SECONDS: z.coerce.number().int().min(10).max(900).default(60),
    OTP_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(10).default(5),
    OTP_MAX_RESENDS: z.coerce.number().int().min(1).max(10).default(3),
    REPORT_REMINDER_INTERVAL_HOURS: z.coerce.number().int().min(1).max(168).default(24),
    OTP_TEST_MODE: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    OTP_TEST_CODE: z
      .string()
      .regex(/^\d{6}$/)
      .default('123456'),
    OTP_TEST_ALLOWED_PHONES: z.string().default(''),
    COLLECTION_PIN_ENCRYPTION_KEY: z.string().min(32).optional(),
    PAY_AT_COLLECTION_ENABLED: z
      .enum(['true', 'false'])
      .default('true')
      .transform((value) => value === 'true'),
    CATALOG_AVAILABILITY_MODE: z
      .enum(['universal', 'territory_based'])
      .default('universal'),
    TEST_UNIVERSAL_AREA_AVAILABILITY: z
      .enum(['true', 'false'])
      .default('true')
      .transform((value) => value === 'true'),
    DEMO_ONLINE_PAYMENT_ENABLED: z
      .enum(['true', 'false'])
      .default('true')
      .transform((value) => value === 'true'),
    CLOUDINARY_CLOUD_NAME: z.string().trim().default(''),
    CLOUDINARY_API_KEY: z.string().trim().default(''),
    CLOUDINARY_API_SECRET: z.string().trim().default(''),
    CLOUDINARY_ENABLED: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    CLOUDINARY_ROOT_FOLDER: z.string().trim().default('pathline'),
    CLOUDINARY_ENVIRONMENT: z
      .enum(['production', 'staging', 'development'])
      .default('production'),
    MEDIA_IMAGE_FORMAT: z.enum(['webp']).default('webp'),
    MEDIA_IMAGE_QUALITY: z.coerce.number().int().min(40).max(100).default(85),
    MEDIA_DOCUMENT_IMAGE_LOSSLESS: z
      .enum(['true', 'false'])
      .default('true')
      .transform((value) => value === 'true'),
    MEDIA_MAX_IMAGE_SIZE_MB: z.coerce.number().int().min(1).max(25).default(10),
    MEDIA_MAX_PDF_SIZE_MB: z.coerce.number().int().min(1).max(50).default(25),
    MEDIA_SIGNED_URL_TTL_SECONDS: z.coerce.number().int().min(60).max(3600).default(300),
    CORS_ORIGINS: z
      .string()
      .default(
        'http://localhost:3000,http://localhost:3001,http://localhost:3002,http://localhost:3003,http://localhost:3004,http://127.0.0.1:3000,http://127.0.0.1:3001,http://127.0.0.1:3002,http://127.0.0.1:3003,http://127.0.0.1:3004,https://pathline.in,https://www.pathline.in,https://pathlinediagnostics.com,https://www.pathlinediagnostics.com,https://pathlinecustomer.netlify.app',
      ),
  })
  .superRefine((config, context) => {
    if (config.MONGO_MIN_POOL_SIZE > config.MONGO_MAX_POOL_SIZE) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['MONGO_MIN_POOL_SIZE'],
        message: 'MONGO_MIN_POOL_SIZE cannot exceed MONGO_MAX_POOL_SIZE.',
      });
    }
    if (config.NODE_ENV === 'production' || config.NODE_ENV === 'staging' || process.env.VERCEL) {
      for (const key of ['MONGO_URI', 'JWT_ACCESS_SECRET'] as const) {
        if (!process.env[key]?.trim() || config[key].startsWith('dev-only-')) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            path: [key],
            message: 'Required deployment setting missing or unsafe.',
          });
        }
      }
    }
    const allowedTestPhones = config.OTP_TEST_ALLOWED_PHONES.split(',')
      .map((phone) => phone.trim())
      .filter(Boolean);

    if (
      config.OTP_TEST_MODE &&
      (!['development', 'test'].includes(config.NODE_ENV) || process.env.VERCEL)
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['OTP_TEST_MODE'],
        message: 'OTP test mode cannot be enabled in production.',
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
  });

export type EnvConfig = z.infer<typeof envSchema> & ReturnType<typeof readDropSettings>;

const rawCatalogMode = (process.env.CATALOG_AVAILABILITY_MODE ?? 'universal').trim().toLowerCase();
const resolvedCatalogMode = rawCatalogMode === 'territory_based' ? 'territory_based' : 'universal';

export const env: EnvConfig = Object.assign(envSchema.parse({
  ...process.env,
  CATALOG_AVAILABILITY_MODE: resolvedCatalogMode,
  TEST_UNIVERSAL_AREA_AVAILABILITY: resolvedCatalogMode === 'universal' ? 'true' : 'false',
  ...(['production','staging'].includes(process.env.NODE_ENV??'')||isServerlessRuntime ? {DEMO_ONLINE_PAYMENT_ENABLED:'false'} : {}),
  ...Object.fromEntries(
    [
      'OTP_HASH_SECRET',
      'COLLECTION_PIN_ENCRYPTION_KEY',
      'OTP_TEST_CODE',
      'SMS_PROVIDER',
      'BHASH_USERNAME',
      'BHASH_SENDER_ID',
      'BHASH_PASSWORD',
      'BHASH_PRIORITY',
      'BHASH_SMS_TYPE',
      'REDIS_URL',
      'MONGO_MAX_POOL_SIZE',
      'MONGO_MIN_POOL_SIZE',
      'MONGO_MAX_IDLE_TIME_MS',
      'MONGO_SERVER_SELECTION_TIMEOUT_MS',
      'MONGO_WAIT_QUEUE_TIMEOUT_MS',
      'MONGO_CONNECT_TIMEOUT_MS',
      'MONGO_APP_NAME',
      'MONGO_SLOW_QUERY_MS',
      'MONGO_MAX_CONNECT_RETRIES',
    ]
      .filter((key) => process.env[key]?.trim() === '')
      .map((key) => [key, undefined]),
  ),
}), readDropSettings(process.env));
