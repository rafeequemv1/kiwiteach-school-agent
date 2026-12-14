import type { TenantDb } from '@kiwiteach/db';
import {
  can,
  DEFAULT_PAPER_BRANDING,
  DEFAULT_PAPER_LAYOUT,
  makeVariant,
  PaperBranding,
  PaperLayout,
  PaperLayoutBody,
  PaperSettingsBody,
  PaperVariant,
  PaperVariantsBody,
  routes,
  SchoolParams,
  SET_CODES,
  TestParams,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import type * as z from 'zod';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { metaSql } from '../lib/bank-store';
import { inChunks } from '../lib/chunks';
import { bank, loadTest } from '../lib/class-test';
import { bankIdsOf } from '../lib/own-questions';
import { recordUsage } from '../lib/question-usage';
import { inSchool } from '../lib/tenant';
import { validate } from '../lib/validate';
import { requireMcqTest } from '../lib/written-test';
import { audit } from './settings';

/**
 * Printing a class test (decision 0007): the school's branding on papers and
 * default layout, a test's own layout, and its paper sets A to D.
 */

const now = () => Math.floor(Date.now() / 1000);

/** Stored JSON read through the contract; anything unreadable falls back to the defaults. */
export function parsed<T extends z.ZodType>(schema: T, text: string | null, fallback: z.output<T>) {
  if (!text) return fallback;
  try {
    const result = schema.safeParse(JSON.parse(text));
    return result.success ? result.data : fallback;
  } catch {
    return fallback;
  }
}

export async function schoolSettings(db: TenantDb, schoolId: string) {
  const row = await db.query
    .selectFrom('school_paper_settings')
    .select(['branding', 'defaults'])
    .where('school_id', '=', schoolId)
    .executeTakeFirst();
  return {
    branding: parsed(PaperBranding, row?.branding ?? null, DEFAULT_PAPER_BRANDING),
    defaults: parsed(PaperLayout, row?.defaults ?? null, DEFAULT_PAPER_LAYOUT),
  };
}

export async function loadVariants(db: TenantDb, schoolId: string, testId: string) {
  const rows = await db.query
    .selectFrom('class_test_variants')
    .select(['set_code', 'shuffle_options', 'question_order', 'option_orders'])
    .where('school_id', '=', schoolId)
    .where('test_id', '=', testId)
    .orderBy('set_code')
    .execute();
  return rows.map((r) =>
    PaperVariant.parse({
      setCode: r.set_code,
      shuffleOptions: r.shuffle_options === 1,
      questionOrder: JSON.parse(r.question_order),
      optionOrders: JSON.parse(r.option_orders),
    }),
  );
}

/** Bank details a paper prints when its layout asks: time to solve, rating, source figure. */
async function printMeta(db: TenantDb, schoolId: string, ids: readonly string[]) {
  const rows = await inChunks([...ids], (part) =>
    bank(db, schoolId)
      .innerJoin('questions as q', 'q.chapter_id', 'c.id')
      .select([
        'q.id',
        'q.time_to_solve',
        'q.quality_rating',
        metaSql('source_figure_url').as('sfu'),
      ])
      .where('q.id', 'in', part)
      .execute(),
  );
  return Object.fromEntries(
    rows.map((r) => [
      r.id,
      {
        timeToSolve: r.time_to_solve,
        qualityRating: r.quality_rating,
        sourceFigureUrl: r.sfu,
      },
    ]),
  );
}

export const paperPrintRoutes = new Hono<AppEnv>()
  .get(routes.paperSettings.path, validate('param', SchoolParams), async (c) => {
    const { schoolId } = c.req.valid('param');
    const settings = await inSchool(c, schoolId, 'tests.write', (db) =>
      schoolSettings(db, schoolId),
    );
    return c.json(routes.paperSettings.response.parse(settings));
  })

  .patch(
    routes.setPaperSettings.path,
    validate('param', SchoolParams),
    validate('json', PaperSettingsBody),
    async (c) => {
      const { schoolId } = c.req.valid('param');
      const body = c.req.valid('json');
      const settings = await inSchool(c, schoolId, 'school.manage', async (db) => {
        const current = await schoolSettings(db, schoolId);
        const next = {
          branding: body.branding ?? current.branding,
          defaults: body.defaults ?? current.defaults,
        };
        const values = {
          branding: JSON.stringify(next.branding),
          defaults: JSON.stringify(next.defaults),
          updated_at: now(),
        };
        await db.query
          .insertInto('school_paper_settings')
          .values({ school_id: schoolId, ...values })
          .onConflict((oc) => oc.column('school_id').doUpdateSet(values))
          .execute();
        await audit(c, db, schoolId, 'school.paper_settings', null, {
          branding: body.branding !== undefined,
          defaults: body.defaults !== undefined,
        });
        return next;
      });
      return c.json(routes.setPaperSettings.response.parse(settings));
    },
  )

  .get(routes.testPaper.path, validate('param', TestParams), async (c) => {
    const { schoolId, testId } = c.req.valid('param');
    const paper = await inSchool(c, schoolId, 'tests.write', async (db, role) => {
      const test = await loadTest(db, schoolId, testId);
      const [settings, own, variants, school, meta] = await Promise.all([
        schoolSettings(db, schoolId),
        db.query
          .selectFrom('class_test_layouts')
          .select('layout')
          .where('school_id', '=', schoolId)
          .where('test_id', '=', testId)
          .executeTakeFirst(),
        loadVariants(db, schoolId, testId),
        db.query
          .selectFrom('schools')
          .select(['name', 'logo_key'])
          .where('id', '=', schoolId)
          .executeTakeFirstOrThrow(),
        printMeta(db, schoolId, bankIdsOf(test.questions)),
      ]);
      return {
        test: {
          id: test.id,
          name: test.name,
          questions: test.questions,
          paperKind: test.paperKind,
          subject: test.subject,
          written: test.written,
        },
        schoolName: school.name,
        logoVersion: school.logo_key?.split('/').at(-1) ?? null,
        layout: parsed(PaperLayout, own?.layout ?? null, settings.defaults),
        layoutSaved: own !== undefined,
        branding: settings.branding,
        canSetDefaults: can(role, 'school.manage'),
        variants,
        questionMeta: meta,
      };
    });
    return c.json(routes.testPaper.response.parse(paper));
  })

  .patch(
    routes.setPaperLayout.path,
    validate('param', TestParams),
    validate('json', PaperLayoutBody),
    async (c) => {
      const { schoolId, testId } = c.req.valid('param');
      const { layout } = c.req.valid('json');
      await inSchool(c, schoolId, 'tests.write', async (db) => {
        await loadTest(db, schoolId, testId);
        const values = { layout: JSON.stringify(layout), updated_at: now() };
        await db.query
          .insertInto('class_test_layouts')
          .values({ test_id: testId, school_id: schoolId, ...values })
          .onConflict((oc) => oc.column('test_id').doUpdateSet(values))
          .execute();
      });
      return c.json(routes.setPaperLayout.response.parse({ layout }));
    },
  )

  /** Replaces the test's sets: A in the test's own order, the others shuffled. */
  .post(
    routes.makePaperVariants.path,
    validate('param', TestParams),
    validate('json', PaperVariantsBody),
    async (c) => {
      const { schoolId, testId } = c.req.valid('param');
      const { sets, shuffleOptions } = c.req.valid('json');
      const variants = await inSchool(c, schoolId, 'tests.write', async (db) => {
        const test = await loadTest(db, schoolId, testId);
        requireMcqTest(test, 'paper sets');
        if (test.questions.length < 2) {
          throw new ApiError(409, 'too_few_questions', 'A test needs two questions for sets.');
        }
        const inputs = test.questions.map((q) => ({
          id: q.id,
          group: q.subjectName ?? '',
          options: q.options,
          kind: q.kind,
        }));
        const seed = crypto.randomUUID();
        const made = SET_CODES.slice(0, sets).map((setCode, i) => ({
          setCode,
          shuffleOptions: i > 0 && shuffleOptions,
          ...(i === 0
            ? { questionOrder: inputs.map((q) => q.id), optionOrders: {} }
            : makeVariant(inputs, `${seed}:${setCode}`, shuffleOptions)),
        }));
        await db.batch([
          db.query
            .deleteFrom('class_test_variants')
            .where('school_id', '=', schoolId)
            .where('test_id', '=', testId),
          ...made.map((v) =>
            db.query.insertInto('class_test_variants').values({
              test_id: testId,
              school_id: schoolId,
              set_code: v.setCode,
              shuffle_options: v.shuffleOptions ? 1 : 0,
              question_order: JSON.stringify(v.questionOrder),
              option_orders: JSON.stringify(v.optionOrders),
            }),
          ),
          ...recordUsage(db, schoolId, 'paper', testId, bankIdsOf(test.questions)),
        ]);
        return made;
      });
      return c.json(routes.makePaperVariants.response.parse({ variants }), 201);
    },
  )

  .delete(routes.clearPaperVariants.path, validate('param', TestParams), async (c) => {
    const { schoolId, testId } = c.req.valid('param');
    await inSchool(c, schoolId, 'tests.write', async (db) => {
      await loadTest(db, schoolId, testId);
      await db.query
        .deleteFrom('class_test_variants')
        .where('school_id', '=', schoolId)
        .where('test_id', '=', testId)
        .execute();
    });
    return c.json(routes.clearPaperVariants.response.parse({ ok: true }));
  });
