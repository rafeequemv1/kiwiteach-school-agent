import { reservePlatformAiSpend, settlePlatformAiSpend, type TenantDb } from '@kiwiteach/db';
import {
  FindingParams,
  QualityChapterQuery,
  QualityQuestionParams,
  QualityRunBody,
  ResolveFindingBody,
  routes,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import { chatModel, costMicros, estimateTokens, type Usage } from '../ai/model';
import { modelFor } from '../ai/model-choice';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { QUESTION_COLUMNS, toBankQuestion } from '../lib/bank-question';
import { chunk } from '../lib/chunks';
import { qualityPrompt, type ReviewQuestion, readIssues, reviewHash } from '../lib/quality';
import { asPlatform } from '../lib/tenant';
import { validate } from '../lib/validate';
import { errorFields, log } from '../log';

/**
 * The AI quality check for operators: reviews a chapter's questions a few at
 * a time (the admin page calls the run again until none are left), keeps the
 * issues found, and lets the operator mark each fixed or dismissed. A question
 * is checked again after it changes. Spend is booked against the platform's
 * monthly AI ceiling.
 */

const OPERATOR = ['operator'] as const;
const MAX_TOKENS = 900;
const MAX_QUESTIONS = 2000;

/** The chapter's questions in use, with whether each was checked since it last changed. */
async function chapterState(db: TenantDb, chapterId: string, since: number | undefined) {
  const [questions, checks] = await Promise.all([
    db.query
      .selectFrom('question_bank_neet')
      .select(['id', 'question_text', 'options', 'correct_index', 'explanation', 'question_type'])
      .where('chapter_id', '=', chapterId)
      .where('retired_at', 'is', null)
      .orderBy('created_at')
      .orderBy('id')
      .limit(MAX_QUESTIONS)
      .execute(),
    db.query
      .selectFrom('question_quality_checks')
      .select(['question_id', 'text_hash', 'checked_at'])
      .where('chapter_id', '=', chapterId)
      .execute(),
  ]);
  const byId = new Map(checks.map((ch) => [ch.question_id, ch]));
  const unchecked = questions.filter((q) => {
    const check = byId.get(q.id);
    return (
      !check ||
      check.text_hash !== reviewHash(q) ||
      (since !== undefined && check.checked_at < since)
    );
  });
  return { questions, unchecked };
}

async function loadChapter(db: TenantDb, chapterId: string) {
  const chapter = await db.query
    .selectFrom('chapters')
    .select(['id', 'name', 'subject_name'])
    .where('id', '=', chapterId)
    .executeTakeFirst();
  if (!chapter) throw new ApiError(404, 'chapter_not_found', 'Chapter not found.');
  return chapter;
}

export const adminQualityRoutes = new Hono<AppEnv>()
  .get(routes.qualityChapter.path, validate('query', QualityChapterQuery), async (c) => {
    const { chapterId, status, since } = c.req.valid('query');
    const result = await asPlatform(c, OPERATOR, async (db) => {
      await loadChapter(db, chapterId);
      const [{ questions, unchecked }, findings] = await Promise.all([
        chapterState(db, chapterId, since),
        db.query
          .selectFrom('question_quality_findings as f')
          .innerJoin('question_bank_neet as q', 'q.id', 'f.question_id')
          .select([
            'f.id',
            'f.question_id',
            'q.question_text',
            'f.category',
            'f.severity',
            'f.note',
            'f.status',
            'f.created_at',
          ])
          .where('f.chapter_id', '=', chapterId)
          .where('f.status', '=', status)
          .orderBy('f.created_at', 'desc')
          .limit(500)
          .execute(),
      ]);
      return {
        total: questions.length,
        checked: questions.length - unchecked.length,
        findings: findings.map((f) => ({
          id: f.id,
          questionId: f.question_id,
          questionText: f.question_text.slice(0, 400),
          category: f.category,
          severity: f.severity,
          note: f.note,
          status: f.status,
          createdAt: f.created_at,
        })),
      };
    });
    return c.json(routes.qualityChapter.response.parse(result));
  })

  .post(routes.qualityRun.path, validate('json', QualityRunBody), async (c) => {
    const { chapterId, batch, since } = c.req.valid('json');
    const userId = c.var.user.id;
    const result = await asPlatform(c, OPERATOR, async (db) => {
      const chapter = await loadChapter(db, chapterId);
      const { unchecked } = await chapterState(db, chapterId, since);
      const todo: ReviewQuestion[] = unchecked.slice(0, batch);
      if (todo.length === 0) return { checked: 0, found: 0, remaining: 0 };
      const topics = (
        await db.query
          .selectFrom('chapter_topics')
          .select('name')
          .where('chapter_id', '=', chapterId)
          .orderBy('position')
          .limit(60)
          .execute()
      ).map((t) => t.name);
      const { system, user } = qualityPrompt(
        { name: chapter.name, subjectName: chapter.subject_name, topics },
        todo,
      );
      const model = chatModel(c.env, false, await modelFor(c, 'assist'));
      const estimate = costMicros(model.id, {
        inputTokens: estimateTokens(system + user),
        outputTokens: MAX_TOKENS,
      });
      const reservation = await reservePlatformAiSpend(
        db,
        estimate,
        c.var.config.aiPlatformMonthlyLimitMicros,
      );
      if ('refused' in reservation) {
        c.header('Retry-After', '3600');
        throw new ApiError(503, 'ai_platform_limit', 'AI is paused for this month.');
      }
      let reply = '';
      let usage: Usage | null = null;
      try {
        const stream = model.stream(
          [
            { role: 'system', content: system },
            { role: 'user', content: user },
          ],
          MAX_TOKENS,
        );
        for (let next = await stream.next(); ; next = await stream.next()) {
          if (next.done) {
            usage = next.value;
            break;
          }
          reply += next.value;
        }
      } finally {
        const cost = costMicros(
          model.id,
          usage ?? {
            inputTokens: estimateTokens(system + user),
            outputTokens: estimateTokens(reply),
          },
        );
        await settlePlatformAiSpend(db, reservation.month, estimate, cost).catch((err) =>
          log('error', 'ai spend could not be settled', {
            ...errorFields(err),
            requestId: c.var.requestId,
          }),
        );
      }
      const issues = readIssues(reply, todo.length);
      const ids = todo.map((q) => q.id);
      const now = Math.floor(Date.now() / 1000);
      const findings = issues.map((i) => ({
        id: crypto.randomUUID(),
        question_id: todo[i.n - 1]?.id ?? '',
        chapter_id: chapterId,
        category: i.category,
        severity: i.severity,
        note: i.note,
      }));
      await db.batch([
        // A new check replaces the open findings of the last one.
        db.query
          .deleteFrom('question_quality_findings')
          .where('question_id', 'in', ids)
          .where('status', '=', 'open'),
        ...chunk(findings, 14).map((part) =>
          db.query.insertInto('question_quality_findings').values(part),
        ),
        ...chunk(todo, 16).map((part) =>
          db.query
            .insertInto('question_quality_checks')
            .values(
              part.map((q) => ({
                question_id: q.id,
                chapter_id: chapterId,
                text_hash: reviewHash(q),
                issues: findings.filter((f) => f.question_id === q.id).length,
                checked_by: userId,
                checked_at: now,
              })),
            )
            .onConflict((oc) =>
              oc.column('question_id').doUpdateSet((eb) => ({
                chapter_id: eb.ref('excluded.chapter_id'),
                text_hash: eb.ref('excluded.text_hash'),
                issues: eb.ref('excluded.issues'),
                checked_by: eb.ref('excluded.checked_by'),
                checked_at: eb.ref('excluded.checked_at'),
              })),
            ),
        ),
      ]);
      return {
        checked: todo.length,
        found: findings.length,
        remaining: unchecked.length - todo.length,
      };
    });
    return c.json(routes.qualityRun.response.parse(result));
  })

  .get(routes.qualityQuestion.path, validate('param', QualityQuestionParams), async (c) => {
    const { questionId } = c.req.valid('param');
    const row = await asPlatform(c, OPERATOR, (db) =>
      db.query
        .selectFrom('question_bank_neet as q')
        .select(QUESTION_COLUMNS)
        .where('q.id', '=', questionId)
        .executeTakeFirst(),
    );
    if (!row) throw new ApiError(404, 'question_not_found', 'Question not found.');
    return c.json(routes.qualityQuestion.response.parse({ question: toBankQuestion(row) }));
  })

  .patch(
    routes.qualityResolve.path,
    validate('param', FindingParams),
    validate('json', ResolveFindingBody),
    async (c) => {
      const { findingId } = c.req.valid('param');
      const { status } = c.req.valid('json');
      await asPlatform(c, OPERATOR, async (db) => {
        const done = await db.query
          .updateTable('question_quality_findings')
          .set({
            status,
            resolved_by: status === 'open' ? null : c.var.user.id,
            resolved_at: status === 'open' ? null : Math.floor(Date.now() / 1000),
          })
          .where('id', '=', findingId)
          .executeTakeFirst();
        if (Number(done.numUpdatedRows) === 0) {
          throw new ApiError(404, 'finding_not_found', 'Finding not found.');
        }
      });
      return c.json({ ok: true as const });
    },
  );
