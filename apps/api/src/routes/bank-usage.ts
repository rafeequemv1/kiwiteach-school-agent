import { QuestionUsesParams, routes, SchoolParams } from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { bankCounts, recentUses } from '../lib/bank-usage';
import { inSchool } from '../lib/tenant';
import { validate } from '../lib/validate';

/** What the school used from its question bank, for the Overview and the bank's "Used" badge. */
export const bankUsageApi = new Hono<AppEnv>()
  .get(routes.bankUse.path, validate('param', SchoolParams), async (c) => {
    const { schoolId } = c.req.valid('param');
    const userId = c.var.user.id;
    const result = await inSchool(c, schoolId, 'questions.read', async (db) => {
      const [banks, recent] = await Promise.all([
        bankCounts(db, schoolId, userId),
        recentUses(db, schoolId, userId),
      ]);
      return { banks, recent };
    });
    return c.json(routes.bankUse.response.parse(result));
  })
  .get(routes.questionUses.path, validate('param', QuestionUsesParams), async (c) => {
    const { schoolId, questionId } = c.req.valid('param');
    const uses = await inSchool(c, schoolId, 'questions.read', (db) =>
      recentUses(db, schoolId, c.var.user.id, questionId),
    );
    return c.json(routes.questionUses.response.parse({ uses }));
  });
