import { reservePlatformAiSpend, settlePlatformAiSpend, type TenantDb } from '@kiwiteach/db';
import type { Context } from 'hono';
import { chatModel, costMicros, estimateTokens, type Usage } from '../ai/model';
import { modelFor } from '../ai/model-choice';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { errorFields, log } from '../log';
import { chunk } from './chunks';
import { qualityPrompt, type ReviewQuestion, readIssues, reviewHash } from './quality';

/**
 * One batch of the AI quality check of a chapter: reviews the next few
 * questions not checked since they last changed, replaces their open
 * findings and records the check. Used by the admin route (one batch per
 * call) and the background job (one batch per alarm, jobs/steps.ts). Spend
 * is booked against the platform's monthly AI ceiling; when it is reached
 * this throws ai_platform_limit.
 */

const MAX_TOKENS = 900;
const MAX_QUESTIONS = 2000;

/** The chapter's questions in use, with whether each was checked since it last changed. */
export async function chapterState(db: TenantDb, chapterId: string, since: number | undefined) {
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

export async function loadQualityChapter(db: TenantDb, chapterId: string) {
  const chapter = await db.query
    .selectFrom('chapters')
    .select(['id', 'name', 'subject_name'])
    .where('id', '=', chapterId)
    .executeTakeFirst();
  if (!chapter) throw new ApiError(404, 'chapter_not_found', 'Chapter not found.');
  return chapter;
}

/** Streams the review and settles its spend; throws ai_platform_limit when refused. */
async function review(c: Context<AppEnv>, db: TenantDb, system: string, user: string) {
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
      usage ?? { inputTokens: estimateTokens(system + user), outputTokens: estimateTokens(reply) },
    );
    await settlePlatformAiSpend(db, reservation.month, estimate, cost).catch((err) =>
      log('error', 'ai spend could not be settled', {
        ...errorFields(err),
        requestId: c.var.requestId,
      }),
    );
  }
  return reply;
}

export async function runQualityBatch(
  c: Context<AppEnv>,
  db: TenantDb,
  { chapterId, batch, since }: { chapterId: string; batch: number; since?: number | undefined },
): Promise<{ checked: number; found: number; remaining: number }> {
  const userId = c.var.user.id;
  const chapter = await loadQualityChapter(db, chapterId);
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
  const reply = await review(c, db, system, user);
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
}
