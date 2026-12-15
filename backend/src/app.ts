import express, { type Express, type RequestHandler } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { openApiSpec } from './config/swagger.js';
import { correlationIdMiddleware } from './middleware/correlationId.js';
import { errorHandler } from './middleware/errorHandler.js';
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
import { collectionOnboardingRouter } from './modules/partnerOnboarding/collectionOnboarding.routes.js';
import { collectionApplicationsAdminRouter } from './modules/partnerOnboarding/collectionApplicationsAdmin.routes.js';

export function createApp(): Express {
  const app = express();
  const allowedOrigins = env.CORS_ORIGINS.split(',').map((origin) => origin.trim());

  const helmetFn =
    (helmet as unknown as { default?: () => RequestHandler }).default ??
    (helmet as unknown as () => RequestHandler);

  app.use(correlationIdMiddleware);
  app.use(helmetFn());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (
          !origin ||
          allowedOrigins.includes(origin) ||
          (env.NODE_ENV === 'development' && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) ||
          /^https:\/\/[a-z0-9-]+\.(vercel|netlify)\.app$/i.test(origin)
        ) {
          callback(null, true);
          return;
        }
        callback(new Error('Origin not allowed by CORS'));
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());
  app.use(
    rateLimit({
      windowMs: 60 * 1000,
      max: 120,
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
      brand: env.BRAND_NAME,
      timestamp: new Date().toISOString(),
    });
  });

  apiV1.get('/ready', (req, res) => {
    const mongoReady = mongoose.connection.readyState === 1;
    sendSuccess(
      req,
      res,
      {
        status: mongoReady ? 'ready' : 'degraded',
        dependencies: {
          mongodb: mongoReady ? 'connected' : 'disconnected',
        },
      },
      mongoReady ? 200 : 503,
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
  apiV1.use('/partner-onboarding/collection', collectionOnboardingRouter);
  apiV1.use('/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

  app.use('/api/v1', apiV1);
  app.use(errorHandler);

  return app;
}
