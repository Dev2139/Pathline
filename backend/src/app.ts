import express, { type Express, type RequestHandler } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';
import {
  ensureDatabase,
  getDatabaseDiagnostics,
  isDatabaseShuttingDown,
  pingDatabase,
} from './config/database.js';
import { logger } from './config/logger.js';
import { env } from './config/env.js';
import { openApiSpec } from './config/swagger.js';
import { correlationIdMiddleware } from './middleware/correlationId.js';
import { AppError, errorHandler } from './middleware/errorHandler.js';
import { getCatalogVersion, publicResponseCache } from './middleware/publicResponseCache.js';
import { sendSuccess } from './utils/response.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { notificationsRouter } from './modules/notifications/notifications.routes.js';
import { locationsRouter } from './modules/locations/locations.routes.js';
import { adminRouter } from './modules/admin/admin.routes.js';
import { superAdminRouter } from './modules/superAdmin/superAdmin.routes.js';
import { catalogRouter } from './modules/catalog/catalog.routes.js';
import { customerRouter } from './modules/customer/customer.routes.js';
import { agentRouter } from './modules/agent/agent.routes.js';
import { laboratoryRouter } from './modules/laboratory/laboratory.routes.js';
import { websiteRouter } from './modules/website/website.routes.js';
import { supportConfigRouter } from './modules/supportConfig/supportConfig.routes.js';
import { cashfreeRouter } from './modules/payments/cashfree.routes.js';
import { collectionOnboardingRouter } from './modules/partnerOnboarding/collectionOnboarding.routes.js';
import { collectionApplicationsAdminRouter } from './modules/partnerOnboarding/collectionApplicationsAdmin.routes.js';
import { resources,management } from './modules/cms/resources.js';
import { cmsRouter, cmsPublicRouter } from './modules/cms/cms.routes.js';
import { otpWorkflowRouter } from './modules/sms/otpWorkflow.routes.js';
import { adminSmsRouter } from './modules/sms/adminSms.routes.js';

function normalizeOrigin(value: string): string {
  return value.trim().replace(/\/+$/, '');
}

const REQUIRED_PRODUCTION_ORIGINS = [
  'https://pathline.in',
  'https://www.pathline.in',
  'https://pathlinediagnostics.com',
  'https://www.pathlinediagnostics.com',
  'https://pathlinecustomer.netlify.app',
  'https://plush-mediumseagreen-walrus-02.hostingersite.com',
];

export function createApp({ manageDatabase = false } = {}): Express {
  const app = express();
  const allowedOrigins = new Set(
    [...REQUIRED_PRODUCTION_ORIGINS, ...env.CORS_ORIGINS.split(',')]
      .map((origin) => normalizeOrigin(origin))
      .filter(Boolean),
  );

  const helmetFn =
    (helmet as unknown as { default?: () => RequestHandler }).default ??
    (helmet as unknown as () => RequestHandler);

  app.use(correlationIdMiddleware);
  app.use(helmetFn());
  app.use(
    cors({
      origin: (origin, callback) => {
        const normalized = origin ? normalizeOrigin(origin) : null;
        const isLocalDevOrigin =
          !!normalized && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(normalized);
        const isAllowed =
          !normalized ||
          allowedOrigins.has(normalized) ||
          (env.NODE_ENV !== 'production' && isLocalDevOrigin);

        if (isAllowed) {
          callback(null, true);
          return;
        }

        callback(new AppError('Origin not allowed by CORS', 403, 'ORIGIN_DENIED'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: [
        'Content-Type',
        'Authorization',
        'X-Portal-Audience',
        'X-Correlation-Id',
        'Idempotency-Key',
      ],
      maxAge: 86400,
    }),
  );
  app.use(
    express.json({
      limit: '2mb',
      verify: (req, _res, buf) => {
        if (buf?.length) {
          (req as unknown as { rawBody?: string }).rawBody = buf.toString('utf8');
        }
      },
    }),
  );
  app.use(cookieParser());
  app.use(
    rateLimit({
      windowMs: 60 * 1000,
      max: env.NODE_ENV === 'production' ? 300 : 1000,
      message: {
        success: false,
        error: { code: 'RATE_LIMIT', message: 'Too many requests. Try again later.' },
      },
      standardHeaders: true,
      legacyHeaders: false,
    }),
  );

  app.get(['/', '/api/index'], (req, res) => {
    sendSuccess(req, res, {
      status: 'ok',
      service: 'pathline-backend',
      apiBase: '/api/v1',
    });
  });

  const apiV1 = express.Router();

  apiV1.get('/', (req, res) => {
    sendSuccess(req, res, {
      status: 'ok',
      service: 'pathline-backend',
      version: 'v1',
    });
  });

  apiV1.get('/health', (req, res) => {
    sendSuccess(req, res, {
      status: 'ok',
      service: 'pathline-backend',
      timestamp: new Date().toISOString(),
    });
  });

  apiV1.use(publicResponseCache);

  // Lightweight catalog revision endpoint for zero-download frontend cache validation
  apiV1.get('/public/cache-version', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.json({ success: true, data: getCatalogVersion() });
  });

  if (manageDatabase) {
    apiV1.use(async (req, res, next) => {
      if (['/ready', '/health/ready', '/health'].includes(req.path)) return next();
      if (isDatabaseShuttingDown()) {
        next(new AppError('Server is shutting down.', 503, 'SERVICE_UNAVAILABLE'));
        return;
      }
      try {
        await ensureDatabase();
        next();
      } catch (error) {
        logger.error(
          {
            correlationId: req.correlationId,
            errorType: error instanceof Error ? error.name : 'Unknown',
            code: error instanceof Error && 'code' in error ? error.code : undefined,
          },
          'MongoDB connection failed',
        );
        next(new AppError('Database temporarily unavailable.', 503, 'SERVICE_UNAVAILABLE'));
      }
    });
  }
  apiV1.get(['/ready', '/health/ready'], async (req, res) => {
    // On a cold start, join the same bounded connection attempt as application requests.
    if (manageDatabase && !isDatabaseShuttingDown()) {
      try {
        await ensureDatabase();
      } catch (error) {
        logger.warn({
          correlationId: req.correlationId,
          errorType: error instanceof Error ? error.name : 'Unknown',
        }, 'Readiness database connection failed');
      }
    }
    const ready = !isDatabaseShuttingDown() && (await pingDatabase());
    const dbDiag = getDatabaseDiagnostics();
    res.setHeader('Cache-Control', 'no-store');
    sendSuccess(
      req,
      res,
      {
        status: ready ? 'ready' : 'degraded',
        dependencies: { mongodb: ready ? 'connected' : 'disconnected' },
        database: {
          instanceId: dbDiag.instanceId,
          appName: dbDiag.appName,
          state: dbDiag.state,
          poolConfig: dbDiag.poolConfig,
          metrics: dbDiag.metrics,
        },
      },
      ready ? 200 : 503,
    );
  });

  apiV1.use('/auth', authRouter);
  apiV1.use('/notifications', notificationsRouter);
  apiV1.use('/locations', locationsRouter);
  apiV1.use('/catalog', catalogRouter);
  apiV1.use('/customer', customerRouter);
  apiV1.use('/agent', agentRouter);
  apiV1.use('/laboratory', laboratoryRouter);
  apiV1.use('/admin/collection-applications', collectionApplicationsAdminRouter);
  apiV1.use('/admin', adminRouter);
  apiV1.use('/super-admin', superAdminRouter);
  apiV1.use('/website', websiteRouter);
  apiV1.use('/support-config', supportConfigRouter);
  apiV1.use('/payments/cashfree', cashfreeRouter);
  apiV1.use('/content', resources,cmsPublicRouter);
  apiV1.use('/super-admin/cms', cmsRouter, management);
  apiV1.use('/partner-onboarding/collection', collectionOnboardingRouter);
  apiV1.use('/otp', otpWorkflowRouter);
  apiV1.use('/admin/sms', adminSmsRouter);
  apiV1.use('/super-admin/sms', adminSmsRouter);
  apiV1.use('/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

  app.use('/api/v1', apiV1);
  app.use((_req, _res, next) => next(new AppError('Route not found', 404, 'NOT_FOUND')));
  app.use(errorHandler);

  return app;
}
