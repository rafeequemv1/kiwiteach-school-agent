import type { TenantDb, UsageKind } from '@kiwiteach/db';
import { chunk, inChunks } from './chunks';

/**
 * Which bank questions a school used (migration 0063): written when a class
 * test is made or its questions change, an online exam is published or paper
 * sets are made; read when picking questions and in the question bank. Every
 * query is pinned to the school, so one school never sees another's usage.
 */

/** 5 values a row: 18 rows stay under D1's 100 bound values. */
const ROWS_PER_INSERT = 18;

/** Inserts recording that `questionIds` were used by `sourceId` (repeats are ignored). */
export function recordUsage(
  db: TenantDb,
  schoolId: string,
  kind: UsageKind,
  sourceId: string,
  questionIds: readonly string[],
) {
  const rows = [...new Set(questionIds)].map((questionId) => ({
    school_id: schoolId,
    question_id: questionId,
    kind,
    source_id: sourceId,
  }));
  return chunk(rows, ROWS_PER_INSERT).map((part) =>
    db.query
      .insertInto('question_usage')
      .values(part)
      .onConflict((oc) => oc.doNothing()),
  );
}

/** Seconds since the epoch, `days` ago. */
export const daysAgo = (days: number) => Math.floor(Date.now() / 1000) - days * 86_400;

/** How many times the school used each of `questionIds`. */
export async function usageCounts(
  db: TenantDb,
  schoolId: string,
  questionIds: readonly string[],
): Promise<Record<string, number>> {
  const rows = await inChunks(questionIds, (part) =>
    db.query
      .selectFrom('question_usage')
      .select((eb) => ['question_id', eb.fn.countAll<number>().as('n')])
      .where('school_id', '=', schoolId)
      .where('question_id', 'in', part)
      .groupBy('question_id')
      .execute(),
  );
  return Object.fromEntries(rows.map((r) => [r.question_id, Number(r.n)]));
}
