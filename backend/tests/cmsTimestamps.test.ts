import express, { type RequestHandler } from 'express';
import request from 'supertest';
import { expect, it, vi } from 'vitest';
import { cmsRouter } from '../src/modules/cms/cms.routes.js';

vi.mock('../src/middleware/auth.js', () => {
  const pass: RequestHandler = (_req, _res, next) => next();
  return { authenticatePortal: () => pass, requirePermission: () => pass };
});

const records = vi.hoisted(() => ({
  doc: { _id: 'doc', updatedAt: undefined as Date | undefined },
  version: { _id: 'version', createdAt: undefined as Date | undefined },
}));

vi.mock('../src/models/Content.js', () => {
  const query = (value: unknown) => ({
    sort() { return this; },
    lean: async () => value,
  });
  return {
    ContentDocumentModel: {
      findOne: async () => records.doc,
      find: () => query([records.doc]),
      findById: () => query(records.doc),
    },
    ContentVersionModel: { find: () => query([records.version]) },
  };
});

const app = express().use(cmsRouter);

it.each([true, false])('serializes CMS timestamps when present = %s', async (present) => {
  const updated = '2025-06-01T12:30:00.000Z';
  const created = '2024-01-01T09:00:00.000Z';
  records.doc.updatedAt = present ? new Date(updated) : undefined;
  records.version.createdAt = present ? new Date(created) : undefined;

  const list = await request(app).get('/content').expect(200);
  const detail = await request(app).get('/content/doc').expect(200);
  const history = await request(app).get('/content/doc/versions').expect(200);
  expect(list.body.data[0].lastUpdated).toBe(present ? updated : undefined);
  expect(detail.body.data.updatedAt).toBe(present ? updated : undefined);
  expect(history.body.data[0].createdAt).toBe(present ? created : undefined);
});
