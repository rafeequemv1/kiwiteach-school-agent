import { CreateAiMcqTestBody, routes, SchoolParams } from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { createAiMcqTest } from '../lib/ai-mcq-test';
import { inSchool } from '../lib/tenant';
import { validate } from '../lib/validate';
import { schoolSettings } from './paper-print';

/**
 * An MCQ paper the AI chat wrote, saved as a class test of the school's own
 * questions (lib/ai-mcq-test.ts). Same rule as making any class test: school
 * members with 'tests.write'.
 */
export const aiMcqTestRoutes = new Hono<AppEnv>().post(
  routes.createAiMcqTest.path,
  validate('param', SchoolParams),
  validate('json', CreateAiMcqTestBody),
  async (c) => {
    const { schoolId } = c.req.valid('param');
    const body = c.req.valid('json');
    const userId = c.var.user.id;
    const test = await inSchool(c, schoolId, 'tests.write', async (db) => {
      const { defaults } = await schoolSettings(db, schoolId);
      return createAiMcqTest(db, schoolId, userId, body, defaults);
    });
    return c.json(routes.createAiMcqTest.response.parse({ test, shortfalls: [] }), 201);
  },
);
