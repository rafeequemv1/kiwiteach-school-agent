import type { TenantDb } from '@kiwiteach/db';
import {
  QUESTION_KINDS,
  type QuestionKind,
  questionKind,
  type TestChapterPick,
} from '@kiwiteach/shared';
import { sql } from 'kysely';
import { bank } from './class-test';
import { excludedFor } from './syllabus';

/**
 * Picking a chapter's questions for a class test: the asked count, matching
 * the difficulty, style and figure mix where the bank allows, never a question
 * the school reported or its syllabus leaves out, and questions none of the school's tests used first.
 */

export interface Candidate {
  id: string;
  difficulty: string | null;
  kind: QuestionKind;
  figure: boolean;
  used: boolean;
}

/** What to fetch: a chapter, optionally narrowed (the replace menu's filters). */
export interface CandidateFilter {
  chapterId: string;
  difficulty?: string | null;
  topics?: readonly string[];
  kind?: Exclude<QuestionKind, 'other'>;
  /** Skip the questions already in this test. */
  excludeTest?: string;
  /** Also skip what this class's syllabus leaves out (the school's always applies). */
  classId?: string | null;
  /** Skip questions the school used at or after this time (Unix seconds). */
  avoidSince?: number;
  /** Only the repeater or regular (+1/+2) batch's questions. */
  batch?: 'repeater' | 'regular';
  limit: number;
}

/** Questions of one batch: anything not marked regular is a repeater question (as the old app). */
export function batchCondition(batch: 'repeater' | 'regular') {
  return batch === 'regular'
    ? sql<boolean>`lower(q.student_batch) = 'regular'`
    : sql<boolean>`lower(q.student_batch) <> 'regular'`;
}

/** A chapter's eligible questions, unused first, otherwise in random order. */
export async function candidates(
  db: TenantDb,
  schoolId: string,
  f: CandidateFilter,
): Promise<Candidate[]> {
  let query = bank(db, schoolId)
    .innerJoin('question_bank_neet as q', 'q.chapter_id', 'c.id')
    .where('c.id', '=', f.chapterId)
    .where('q.retired_at', 'is', null)
    .where('q.id', 'not in', (eb) =>
      eb
        .selectFrom('question_flags as f')
        .select('f.question_id')
        .where('f.school_id', '=', schoolId),
    )
    .where((eb) => eb.not(eb.exists(excludedFor(db, schoolId, f.classId))));
  if (f.avoidSince !== undefined) {
    const since = f.avoidSince;
    query = query.where((eb) =>
      eb.not(
        eb.exists(
          eb
            .selectFrom('question_usage as r')
            .select('r.question_id')
            .where('r.school_id', '=', schoolId)
            .whereRef('r.question_id', '=', 'q.id')
            .where('r.used_at', '>=', since),
        ),
      ),
    );
  }
  if (f.difficulty) query = query.where('q.difficulty', '=', f.difficulty);
  if (f.batch) query = query.where(batchCondition(f.batch));
  if (f.topics && f.topics.length > 0) query = query.where('q.topic_tag', 'in', [...f.topics]);
  if (f.kind) query = query.where('q.question_type', 'in', [...QUESTION_KINDS[f.kind]]);
  // A subquery, not a list: D1 allows only 100 bound values in one statement.
  if (f.excludeTest) {
    const testId = f.excludeTest;
    query = query.where('q.id', 'not in', (eb) =>
      eb
        .selectFrom('class_test_questions as x')
        .select('x.question_id')
        .where('x.school_id', '=', schoolId)
        .where('x.test_id', '=', testId),
    );
  }
  const rows = await query
    .select((eb) => [
      'q.id',
      'q.difficulty',
      'q.question_type',
      eb
        .or([
          eb('q.figure_url', 'is not', null),
          eb('q.stem_image_urls', 'not in', ['{}', '[]']),
          eb('q.option_image_urls', 'not in', ['{}', '[]']),
        ])
        .as('figure'),
      eb
        .exists(
          eb
            .selectFrom('question_usage as u')
            .select('u.question_id')
            .where('u.school_id', '=', schoolId)
            .whereRef('u.question_id', '=', 'q.id'),
        )
        .as('used'),
    ])
    .orderBy('used')
    .orderBy(sql`random()`)
    .limit(f.limit)
    .execute();
  return rows.map((r) => ({
    id: r.id,
    difficulty: r.difficulty,
    kind: questionKind(r.question_type),
    figure: Boolean(r.figure),
    used: Boolean(r.used),
  }));
}

/** Slots along one dimension: so many of each key, plus `flex` slots for any key. */
class Slots {
  private readonly supply = new Map<string, number>();

  constructor(
    private readonly exact: Map<string, number>,
    private flex: number,
    private readonly open: boolean,
  ) {}

  static mix(mix: Partial<Record<string, number>> | undefined, total: number): Slots {
    if (!mix) return new Slots(new Map(), total, true);
    const exact = new Map(Object.entries(mix).map(([k, v]) => [k, v ?? 0]));
    const asked = [...exact.values()].reduce((a, b) => a + b, 0);
    return new Slots(exact, Math.max(0, total - asked), false);
  }

  /** Counts the questions still on offer for each key. */
  offer(key: string, delta: number) {
    this.supply.set(key, (this.supply.get(key) ?? 0) + delta);
  }

  fits(key: string): boolean {
    return this.open || (this.exact.get(key) ?? 0) > 0 || this.flex > 0;
  }

  /** How badly the mix needs a question of this key: slots left over questions left. */
  need(key: string): number {
    const own = this.exact.get(key) ?? 0;
    return own > 0 ? own / Math.max(1, this.supply.get(key) ?? 0) : 0;
  }

  take(key: string) {
    const own = this.exact.get(key) ?? 0;
    if (own > 0) this.exact.set(key, own - 1);
    else this.flex -= 1;
  }
}

/**
 * Chooses up to pick.count of `pool` (already in preference order: unused
 * first). Each step takes the question that fills the scarcest difficulty,
 * style and figure slots, ties going to the earlier one; when nothing fits
 * the mix any more, any question fills the count.
 */
export function choose(pool: readonly Candidate[], pick: TestChapterPick): string[] {
  const n = pick.count;
  const dims = [
    { slots: Slots.mix(pick.difficultyMix, n), key: (c: Candidate) => c.difficulty ?? '' },
    { slots: Slots.mix(pick.styleMix, n), key: (c: Candidate) => c.kind },
    {
      slots: Slots.mix(
        pick.figureCount === undefined
          ? undefined
          : { yes: pick.figureCount, no: n - pick.figureCount },
        n,
      ),
      key: (c: Candidate) => (c.figure ? 'yes' : 'no'),
    },
  ];
  const left = [...pool];
  for (const c of left) for (const d of dims) d.slots.offer(d.key(c), 1);
  const chosen: string[] = [];
  const take = (i: number) => {
    const [c] = left.splice(i, 1);
    if (!c) return;
    for (const d of dims) {
      d.slots.take(d.key(c));
      d.slots.offer(d.key(c), -1);
    }
    chosen.push(c.id);
  };
  while (chosen.length < n && left.length > 0) {
    let best = -1;
    let bestScore = -1;
    left.forEach((c, i) => {
      if (!dims.every((d) => d.slots.fits(d.key(c)))) return;
      const score = dims.reduce((sum, d) => sum + d.slots.need(d.key(c)), 0);
      if (score > bestScore) {
        best = i;
        bestScore = score;
      }
    });
    if (best < 0) break;
    take(best);
  }
  while (chosen.length < n && left.length > 0) take(0);
  return chosen;
}

/** How many candidates to look at for a pick: enough to meet a mix. */
export const poolSize = (count: number) => Math.min(3000, Math.max(200, count * 30));
