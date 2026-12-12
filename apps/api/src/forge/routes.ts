import {
  ForgeAttachBody,
  ForgeDraftParams,
  ForgeSpec,
  routes,
  SchoolParams,
  SlideFiguresParams,
} from '@kiwiteach/shared';
import type { Context } from 'hono';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { inSchool } from '../lib/tenant';
import { validate } from '../lib/validate';
import { audit } from '../routes/settings';
import { attachDraft } from './attach';
import {
  allowanceOf,
  createForgeDraft,
  forgeChapters,
  forgeEstimate,
  startForgeRunner,
} from './drafts';
import { slideFigures } from './figures';

/**
 * The class test creator's "Generate with AI" (ai-forge.ts in @kiwiteach/shared):
 * see the cost and the allowance first, start a chapter draft (written in the
 * JobRunner Durable Object; the page polls the draft), then add it to the
 * test just made. And the chapter figures the slide editor offers.
 */

const refuseDemo = (c: Context<AppEnv>) => {
  // Demo accounts get canned answers and spend nothing; writing questions would.
  if (c.var.user.demoExpiresAt !== null) {
    throw new ApiError(403, 'demo_no_forge', 'Writing questions with AI is not part of the demo.');
  }
};

export const forgeRoutes = new Hono<AppEnv>()
  .post(
    routes.aiForgeEstimate.path,
    validate('param', SchoolParams),
    validate('json', ForgeSpec),
    async (c) => {
      const { schoolId } = c.req.valid('param');
      const spec = c.req.valid('json');
      const body = await inSchool(c, schoolId, 'ai.use', async (db) => {
        const f = { db, env: c.env, schoolId, userId: c.var.user.id, requestId: c.var.requestId };
        const [chapters, allowance] = await Promise.all([
          forgeChapters(f, spec.chapterIds),
          allowanceOf(f),
        ]);
        return { chapters, allowance, estimateMicros: forgeEstimate(f, spec.count) };
      });
      return c.json(routes.aiForgeEstimate.response.parse(body));
    },
  )

  .post(
    routes.aiForgeStart.path,
    validate('param', SchoolParams),
    validate('json', ForgeSpec),
    async (c) => {
      const { schoolId } = c.req.valid('param');
      const spec = c.req.valid('json');
      refuseDemo(c);
      const draft = await inSchool(c, schoolId, 'ai.use', async (db) => {
        const f = { db, env: c.env, schoolId, userId: c.var.user.id, requestId: c.var.requestId };
        const made = await createForgeDraft(f, spec);
        await startForgeRunner(f, made.id);
        await audit(c, db, schoolId, 'ai.forge.start', made.id, { count: spec.count });
        return made;
      });
      return c.json(
        routes.aiForgeStart.response.parse({
          draft: { id: draft.id, status: 'generating', count: draft.bankMixed, target: spec.count },
        }),
        201,
      );
    },
  )

  .post(
    routes.aiForgeAttach.path,
    validate('param', ForgeDraftParams),
    validate('json', ForgeAttachBody),
    async (c) => {
      const { schoolId, draftId } = c.req.valid('param');
      const target = c.req.valid('json');
      const made = await inSchool(c, schoolId, 'tests.write', async (db) => {
        const out = await attachDraft(db, schoolId, c.var.user.id, draftId, target);
        await audit(c, db, schoolId, 'ai.forge.attach', out.testId, { count: out.count });
        return out;
      });
      return c.json(
        routes.aiForgeAttach.response.parse({ testId: made.testId, added: made.count }),
        'testId' in target ? 200 : 201,
      );
    },
  )

  .get(routes.slideFigures.path, validate('param', SlideFiguresParams), async (c) => {
    const { schoolId, chapterId } = c.req.valid('param');
    const figures = await inSchool(c, schoolId, 'ai.use', (db) =>
      slideFigures(db, schoolId, chapterId),
    );
    if (!figures) throw new ApiError(404, 'chapter_not_found', 'That chapter is not available.');
    return c.json(routes.slideFigures.response.parse({ figures }));
  });
