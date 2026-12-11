import { env } from './env.js';

export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: `${env.BRAND_NAME} Diagnostic Marketplace API`,
    version: '1.0.0',
    description:
      'Modular monolith REST API for the multi-vendor diagnostic healthcare marketplace.',
  },
  servers: [{ url: '/api/v1', description: 'API v1' }],
  components: {
    securitySchemes: {
      BearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  paths: {
    '/health': {
      get: {
        summary: 'Liveness check',
        responses: {
          '200': { description: 'Service is alive' },
        },
      },
    },
    '/ready': {
      get: {
        summary: 'Readiness check (MongoDB & Redis)',
        responses: {
          '200': { description: 'Dependencies ready' },
          '503': { description: 'Dependencies unavailable' },
        },
      },
    },
  },
};
