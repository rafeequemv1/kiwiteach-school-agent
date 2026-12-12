import { CreateWrittenTestBody, routes, SchoolParams } from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { inSchool } from '../lib/tenant';
import { validate } from '../lib/validate';
import { createWrittenTest } from '../lib/written-test';
import { schoolSettings } from './paper-print';

/**
 * Written class tests (migration 0091): the AI chat's descriptive paper saved
 * as a class test of its own. Same rule as making any class test: school
 * members with 'tests.write'. The paper keeps the school's default fonts and
 * margins, printed as a written paper (lib/written-test.ts).
 */
export const writtenClassTestRoutes = new Hono<AppEnv>().post(
  routes.createWrittenTest.path,
  validate('param', SchoolParams),
  validate('json', CreateWrittenTestBody),
  async (c) => {
    const { schoolId } = c.req.valid('param');
    const body = c.req.valid('json');
    const userId = c.var.user.id;
    const test = await inSchool(c, schoolId, 'tests.write', async (db) => {
      const { defaults } = await schoolSettings(db, schoolId);
      return createWrittenTest(db, schoolId, userId, body, defaults);
    });
    return c.json(routes.createWrittenTest.response.parse({ test, shortfalls: [] }), 201);
  },
);
