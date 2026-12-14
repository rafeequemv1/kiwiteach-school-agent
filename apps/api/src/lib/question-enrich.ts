import { reservePlatformAiSpend, settlePlatformAiSpend, type TenantDb } from '@kiwiteach/db';
import type { EnrichField, EnrichFill, EnrichScope } from '@kiwiteach/shared';
import type { Context } from 'hono';
import { chatModel, costMicros, estimateTokens, type Usage } from '../ai/model';
import { modelFor } from '../ai/model-choice';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { errorFields, log } from '../log';
import { fromStoreDifficulty, toStoreDifficulty } from './bank-store';
import { chunk } from './chunks';
import {
  AI_FIELDS,
  type EnrichQuestion,
  enrichPrompt,
  estimateSeconds,
  readFills,
} from './enrich-prompt';
import { anyBlank, gapCondition } from './question-gaps';
import { answerIndex, imageKeys, imageUrl, optionTexts } from './question-store';

/**
 * Bulk AI enrichment of a chapter's or collection's bank questions: fills
 * only blank fields, a few questions per model request. A run logs every
 * question it visits (question_enrich_log), so it never visits one twice;
 * the background job (jobs/steps.ts) calls runEnrichBatch once per alarm.
 * Spend is booked against the platform's monthly AI ceiling; when that is
 * reached this throws ai_platform_limit.
 */

/** Questions per request: explanations are long, so fewer of them. */
export const batchSize = (fields: readonly EnrichField[]) =>
  fields.includes('explanation') ? 4 : 8;

function inScope(db: TenantDb, scope: EnrichScope) {
  const query = db.query
    .selectFrom('questions as q')
    .innerJoin('chapters as ch', 'ch.id', 'q.chapter_id')
    .where('q.status', '!=', 'retired');
  return 'chapterId' in scope
    ? query.where('q.chapter_id', '=', scope.chapterId)
    : query.where('ch.kb_id', '=', scope.collectionId);
}

/** The scope's questions with a blank field that this run has not visited yet. */
function unvisited(
  db: TenantDb,
  scope: EnrichScope,
  fields: readonly EnrichField[],
  runId: string | null | undefined,
) {
  const query = inScope(db, scope).where(anyBlank(fields));
  if (!runId) return query;
  return query.where('q.id', 'not in', (eb) =>
    eb.selectFrom('question_enrich_log as l').select('l.question_id').where('l.run_id', '=', runId),
  );
}

/** How many questions the scope has, how many lack each field, and how many a run would visit. */
export async function enrichState(
  db: TenantDb,
  scope: EnrichScope,
  fields: readonly EnrichField[],
  runId?: string,
) {
  const todo = unvisited(db, scope, fields, runId);
  const count = (q: ReturnType<typeof inScope>) =>
    q
      .select((eb) => eb.fn.countAll<number>().as('n'))
      .executeTakeFirstOrThrow()
      .then((r) => Number(r.n));
  const [total, left, ...each] = await Promise.all([
    count(inScope(db, scope)),
    count(todo),
    ...fields.map((f) => count(inScope(db, scope).where(gapCondition(f)))),
  ]);
  const blanks = Object.fromEntries(fields.map((f, i) => [f, each[i] ?? 0]));
  return { total, blanks, todo: left };
}

async function candidates(
  db: TenantDb,
  scope: EnrichScope,
  fields: readonly EnrichField[],
  runId: string | null,
  limit: number,
) {
  const rows = await unvisited(db, scope, fields, runId)
    .select([
      'q.id',
      'q.stem',
      'q.options',
      'q.answer',
      'q.question_type',
      'q.difficulty',
      'q.topic',
      'q.explanation',
      'q.quality_rating',
      'q.time_to_solve',
      'q.chapter_id',
      'q.images',
      'ch.name as chapter_label',
      'ch.subject_name as subject_label',
    ])
    .orderBy('q.id')
    .limit(limit)
    .execute();
  // In the shape the prompt and fills already use (the old bank's columns).
  return rows.map((r) => {
    const image = imageKeys(r.images)[0];
    return {
      id: r.id,
      question_text: r.stem,
      options: JSON.stringify(optionTexts(r.options)),
      correct_index: answerIndex(r.answer),
      question_type: r.question_type,
      difficulty: fromStoreDifficulty(r.difficulty),
      topic_tag: r.topic,
      explanation: r.explanation,
      quality_rating: r.quality_rating,
      time_to_solve: r.time_to_solve,
      chapter_id: r.chapter_id,
      figure_url: image ? imageUrl(image) : null,
      chapter_label: r.chapter_label,
      subject_label: r.subject_label,
    };
  });
}
type Candidate = Awaited<ReturnType<typeof candidates>>[number];

const blank = (v: string | null) => v === null || v.trim() === '';

/** The requested fields that are blank on this question. */
function blankFields(q: Candidate, fields: readonly EnrichField[]): EnrichField[] {
  return fields.filter((f) => {
    if (f === 'difficulty') return blank(q.difficulty);
    if (f === 'topic') return blank(q.topic_tag);
    if (f === 'explanation') return blank(q.explanation);
    if (f === 'answer') return q.correct_index === null;
    if (f === 'rating') return q.quality_rating === null;
    return q.time_to_solve === null;
  });
}

async function topicsOf(db: TenantDb, chapterIds: readonly string[]) {
  const rows =
    chapterIds.length === 0
      ? []
      : await db.query
          .selectFrom('chapter_topics')
          .select(['chapter_id', 'name'])
          .where('chapter_id', 'in', [...chapterIds])
          .orderBy('position')
          .limit(400)
          .execute();
  const map = new Map<string, string[]>();
  for (const r of rows) {
    const list = map.get(r.chapter_id) ?? [];
    if (list.length < 40) list.push(r.name);
    map.set(r.chapter_id, list);
  }
  return map;
}

/** One metered model request; throws ai_platform_limit when the ceiling is reached. */
async function complete(
  c: Context<AppEnv>,
  db: TenantDb,
  system: string,
  user: string,
  max: number,
) {
  const model = chatModel(c.env, false, await modelFor(c, 'assist'));
  const input = estimateTokens(system + user);
  const estimate = costMicros(model.id, { inputTokens: input, outputTokens: max });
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
      max,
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
      usage ?? { inputTokens: input, outputTokens: estimateTokens(reply) },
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

/** Fills for the given questions: the model's for AI fields, the estimate for time. */
async function fillsFor(
  c: Context<AppEnv>,
  db: TenantDb,
  todo: readonly Candidate[],
  fields: readonly EnrichField[],
): Promise<EnrichFill[]> {
  const wanted = todo.map((q) => blankFields(q, fields));
  const ai = AI_FIELDS.filter((f) => wanted.some((w) => w.includes(f)));
  let fills: EnrichFill[] = todo.map(() => ({}));
  if (ai.length > 0) {
    const questions: readonly EnrichQuestion[] = todo;
    const topics = await topicsOf(db, [...new Set(todo.flatMap((q) => q.chapter_id ?? []))]);
    const { system, user } = enrichPrompt(questions, ai, topics);
    const max = Math.min(3000, todo.length * (ai.includes('explanation') ? 260 : 60));
    fills = readFills(await complete(c, db, system, user, max), questions, ai, topics);
  }
  return todo.map((q, i) => {
    const fill: EnrichFill = {};
    const got = fills[i] ?? {};
    for (const f of wanted[i] ?? []) {
      if (f === 'time') fill.time = estimateSeconds(q, got.difficulty);
      else if (got[f] !== undefined) Object.assign(fill, { [f]: got[f] });
    }
    return fill;
  });
}

export async function previewEnrich(
  c: Context<AppEnv>,
  db: TenantDb,
  { scope, fields, sample }: { scope: EnrichScope; fields: EnrichField[]; sample: number },
) {
  const state = await enrichState(db, scope, fields);
  const todo = sample > 0 ? await candidates(db, scope, fields, null, sample) : [];
  const fills = todo.length > 0 ? await fillsFor(c, db, todo, fields) : [];
  return {
    ...state,
    samples: todo.map((q, i) => ({
      questionId: q.id,
      questionText: q.question_text.slice(0, 500),
      fills: fills[i] ?? {},
    })),
  };
}

/** A fill as store columns: difficulty lower case, the answer as {"index": n}. */
function storeSet(entries: [EnrichField, string | number][]) {
  const set: {
    difficulty?: 'easy' | 'medium' | 'hard' | null;
    topic?: string;
    answer?: string;
    explanation?: string;
    quality_rating?: number;
    time_to_solve?: number;
  } = {};
  for (const [f, v] of entries) {
    if (f === 'difficulty') set.difficulty = toStoreDifficulty(String(v));
    else if (f === 'topic') set.topic = String(v);
    else if (f === 'answer') set.answer = JSON.stringify({ index: Number(v) });
    else if (f === 'explanation') set.explanation = String(v);
    else if (f === 'rating') set.quality_rating = Number(v);
    else set.time_to_solve = Number(v);
  }
  return set;
}

/** One chunk of a run: the next questions it has not visited, filled and logged. */
export async function runEnrichBatch(
  c: Context<AppEnv>,
  db: TenantDb,
  task: { scope: EnrichScope; fields: EnrichField[]; runId: string; jobId: string },
): Promise<{ visited: number; filled: number; remaining: number }> {
  const todo = await candidates(db, task.scope, task.fields, task.runId, batchSize(task.fields));
  if (todo.length === 0) return { visited: 0, filled: 0, remaining: 0 };
  const fills = await fillsFor(c, db, todo, task.fields);
  const userId = c.var.user.id;
  const logRows: {
    id: string;
    job_id: string;
    run_id: string;
    question_id: string;
    field: EnrichField | 'none';
    value: string | null;
    created_by: string;
  }[] = [];
  const updates = todo.flatMap((q, i) => {
    const entries = Object.entries(fills[i] ?? {}) as [EnrichField, string | number][];
    const row = (field: EnrichField | 'none', value: string | null) => ({
      id: crypto.randomUUID(),
      job_id: task.jobId,
      run_id: task.runId,
      question_id: q.id,
      field,
      value,
      created_by: userId,
    });
    if (entries.length === 0) {
      logRows.push(row('none', null));
      return [];
    }
    for (const [field, value] of entries) logRows.push(row(field, String(value)));
    return [db.query.updateTable('questions').set(storeSet(entries)).where('id', '=', q.id)];
  });
  await db.batch([
    ...updates,
    ...chunk(logRows, 12).map((part) => db.query.insertInto('question_enrich_log').values(part)),
  ]);
  const { todo: remaining } = await enrichState(db, task.scope, task.fields, task.runId);
  return { visited: todo.length, filled: updates.length, remaining };
}
