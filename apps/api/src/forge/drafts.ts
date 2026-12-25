import { budgetMonth } from '@kiwiteach/db';
import { type DraftedQuestion, FORGE_CHUNK, type ForgeSpec } from '@kiwiteach/shared';
import { ApiError } from '../errors';
import { ensureRunner } from '../jobs/start';
import { QUESTION_COLUMNS, toBankQuestion } from '../lib/bank-question';
import { LIVE_STATUS } from '../lib/bank-store';
import { bank, pickQuestions } from '../lib/class-test';
import { chunkEstimate, type ForgeEnv, forgeChunk } from './chunk';

/**
 * Chapter drafts: checking what was asked against the school's bank,
 * estimating the cost, creating the draft (with any bank questions mixed in)
 * and setting it going, in the request for a short one or in the JobRunner
 * Durable Object (`forge:<draft id>`) otherwise.
 */

export const runnerName = (draftId: string) => `forge:${draftId}`;
/** Most bank questions one draft may mix in. */
export const MAX_BANK_MIX = 30;

/** The asked-for chapters the school may use, with their bank counts and whether they have text. */
export async function forgeChapters(f: ForgeEnv, chapterIds: readonly string[]) {
  const ids = [...new Set(chapterIds)];
  const rows = await bank(f.db, f.schoolId)
    .leftJoin('questions as q', (j) =>
      j.onRef('q.chapter_id', '=', 'c.id').on('q.status', '=', LIVE_STATUS),
    )
    .select((eb) => [
      'c.id',
      'c.name',
      'c.subject_name',
      eb.fn.count<number>('q.id').as('n'),
      eb
        .case()
        .when(eb.fn('length', [eb.fn('trim', ['c.raw_text'])]), '>', 0)
        .then(1)
        .else(0)
        .end()
        .as('has_text'),
    ])
    .where('c.id', 'in', ids)
    .groupBy(['c.id', 'c.name', 'c.subject_name', 'c.raw_text'])
    .execute();
  if (rows.length !== ids.length) {
    throw new ApiError(404, 'chapter_not_found', 'One of those chapters is not available.');
  }
  return ids.map((id) => {
    const r = rows.find((x) => x.id === id);
    return {
      id,
      name: r?.name ?? '',
      subject: r?.subject_name ?? null,
      bankCount: Number(r?.n ?? 0),
      hasText: Number(r?.has_text ?? 0) === 1,
    };
  });
}

/** Expected cost of the whole draft (one request per chunk), in micro-dollars. */
export function forgeEstimate(f: ForgeEnv, count: number): number {
  const chunks = Math.ceil(count / FORGE_CHUNK);
  return chunks * chunkEstimate(f.env, FORGE_CHUNK);
}

/** The school's allowance this month, for the confirm step. */
export async function allowanceOf(f: ForgeEnv) {
  const [budget, spend] = await Promise.all([
    f.db.query
      .selectFrom('ai_budgets')
      .select('monthly_limit_micros')
      .where('school_id', '=', f.schoolId)
      .executeTakeFirst(),
    f.db.query
      .selectFrom('ai_spend')
      .select(['spent_micros', 'reserved_micros'])
      .where('school_id', '=', f.schoolId)
      .where('month', '=', budgetMonth())
      .executeTakeFirst(),
  ]);
  if (!budget) return null;
  return {
    limitMicros: budget.monthly_limit_micros,
    spentMicros: spend?.spent_micros ?? 0,
    reservedMicros: spend?.reserved_micros ?? 0,
  };
}

/** Bank questions from these chapters, spread across them, as draft entries. */
async function bankMix(f: ForgeEnv, chapterIds: readonly string[], count: number) {
  if (count <= 0) return [];
  const ids: string[] = [];
  const per = Math.ceil(count / chapterIds.length);
  for (const chapterId of chapterIds) {
    if (ids.length >= count) break;
    ids.push(
      ...(await pickQuestions(f.db, f.schoolId, {
        chapterId,
        count: Math.min(per, count - ids.length),
        oneOption: true,
      })),
    );
  }
  if (ids.length === 0) return [];
  const rows = await bank(f.db, f.schoolId)
    .innerJoin('questions as q', 'q.chapter_id', 'c.id')
    .select(QUESTION_COLUMNS)
    .where('q.id', 'in', ids)
    .execute();
  return ids.flatMap((id): DraftedQuestion[] => {
    const r = rows.find((x) => x.id === id);
    if (!r) return [];
    const q = toBankQuestion(r);
    return [
      {
        text: q.questionText,
        options: q.options.slice(0, 6),
        correctIndex: q.correctIndex,
        difficulty: q.difficulty,
        explanation: q.explanation,
        bankQuestionId: q.id,
        chapterId: r.chapter_id,
        topic: q.topicTag,
      },
    ];
  });
}

/**
 * Creates a chapter draft (status generating) and returns it. `bankCount`
 * bank questions from the same chapters are mixed in first.
 */
export async function createForgeDraft(
  f: ForgeEnv,
  spec: ForgeSpec,
  { bankCount = 0, chatId = null }: { bankCount?: number; chatId?: string | null } = {},
) {
  const chapters = await forgeChapters(f, spec.chapterIds);
  if (!chapters.some((c) => c.hasText)) {
    throw new ApiError(
      409,
      'chapter_no_text',
      'Those chapters have no text to write questions from yet.',
    );
  }
  const mixed = await bankMix(f, spec.chapterIds, Math.min(bankCount, MAX_BANK_MIX));
  const id = crypto.randomUUID();
  const names = chapters.map((c) => c.name).join(', ');
  const title = `${names}: new questions`.slice(0, 200);
  await f.db.query
    .insertInto('ai_question_drafts')
    .values({
      id,
      school_id: f.schoolId,
      user_id: f.userId,
      chat_id: chatId,
      attachment_id: null,
      title,
      questions: JSON.stringify(mixed),
      kind: 'chapters',
      status: 'generating',
      spec: JSON.stringify(spec),
      updated_at: Math.floor(Date.now() / 1000),
    })
    .execute();
  return { id, title, chapters, bankMixed: mixed.length };
}

/** Hands the draft to its Durable Object, which works through it chunk by chunk. */
export function startForgeRunner(f: ForgeEnv, draftId: string) {
  return ensureRunner(f.env, runnerName(draftId), {
    kind: 'forge',
    draftId,
    schoolId: f.schoolId,
    userId: f.userId,
  });
}

/**
 * Writes a short draft (one chunk) in this request; a longer one, or one
 * whose first chunk left it short, goes on in the Durable Object.
 */
export async function runOrStart(f: ForgeEnv, draftId: string, count: number) {
  if (count <= FORGE_CHUNK) {
    const out = await forgeChunk(f, draftId);
    if (out.state !== 'generating' && out.state !== 'busy') return out.state;
  }
  await startForgeRunner(f, draftId);
  return 'generating' as const;
}
