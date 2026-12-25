import type { TenantDb } from '@kiwiteach/db';
import type { BankCount, QuestionUse } from '@kiwiteach/shared';
import { type Expression, type SqlBool, sql } from 'kysely';
import { currentSyllabusSql, LIVE_STATUS } from './bank-store';
import { inChunks } from './chunks';
import { bank } from './class-test';

/**
 * What a school did with its question bank, read from question_usage: how many
 * questions each bank has and how many were used, and which test, exam and
 * classes used them. Class, exam and maker are looked up from the test itself,
 * so renaming a test or changing its classes shows here too.
 */

/** Uses shown at most. */
const RECENT = 50;

/** Uses joined to the test or online exam they came from, in this school only. */
function uses(db: TenantDb, schoolId: string) {
  return bank(db, schoolId)
    .innerJoin('questions as q', 'q.chapter_id', 'c.id')
    .innerJoin('question_usage as u', (j) =>
      j.onRef('u.question_id', '=', 'q.id').on('u.school_id', '=', schoolId),
    )
    .leftJoin('class_tests as t', (j) =>
      j
        .onRef('t.id', '=', 'u.source_id')
        .on('t.school_id', '=', schoolId)
        .on('u.kind', '!=', 'online_exam'),
    )
    .leftJoin('online_exams as e', (j) =>
      j
        .onRef('e.id', '=', 'u.source_id')
        .on('e.school_id', '=', schoolId)
        .on('u.kind', '=', 'online_exam'),
    );
}

const madeBy = (userId: string) => sql<SqlBool>`coalesce(t.created_by, e.created_by) = ${userId}`;

export async function bankCounts(
  db: TenantDb,
  schoolId: string,
  userId: string,
): Promise<BankCount[]> {
  const live = <T>(on: Expression<SqlBool>, value: Expression<T>) =>
    sql<number>`count(distinct case when ${on} then ${value} end)`;
  const [totals, used] = await Promise.all([
    bank(db, schoolId)
      .innerJoin('questions as q', 'q.chapter_id', 'c.id')
      .where('q.status', '=', LIVE_STATUS)
      .where(currentSyllabusSql)
      .select((eb) => ['c.kb_name as name', eb.fn.countAll<number>().as('n')])
      .groupBy('c.kb_name')
      .orderBy('c.kb_name')
      .execute(),
    uses(db, schoolId)
      .where('q.status', '=', LIVE_STATUS)
      .where(currentSyllabusSql)
      .select((eb) => [
        'c.kb_name as name',
        eb.fn.count<number>('q.id').distinct().as('used'),
        live(madeBy(userId), eb.ref('q.id')).as('mine'),
      ])
      .groupBy('c.kb_name')
      .execute(),
  ]);
  const byName = new Map(used.map((r) => [r.name, r]));
  return totals.map((r) => ({
    name: r.name ?? '',
    total: Number(r.n),
    used: Number(byName.get(r.name)?.used ?? 0),
    mine: Number(byName.get(r.name)?.mine ?? 0),
  }));
}

/** The school's latest uses, or every recent use of one question. */
export async function recentUses(
  db: TenantDb,
  schoolId: string,
  userId: string,
  questionId?: string,
): Promise<QuestionUse[]> {
  let query = uses(db, schoolId);
  if (questionId) query = query.where('q.id', '=', questionId);
  const rows = await query
    .select((eb) => [
      'u.kind',
      'u.source_id as id',
      sql<string | null>`coalesce(t.name, e.name)`.as('name'),
      sql<string | null>`group_concat(distinct c.kb_name)`.as('exams'),
      eb.fn.max('u.used_at').as('usedAt'),
      eb.fn.count<number>('q.id').distinct().as('questions'),
      sql<number | null>`max(${madeBy(userId)})`.as('mine'),
    ])
    .groupBy(['u.kind', 'u.source_id'])
    .orderBy('usedAt', 'desc')
    .orderBy('u.source_id')
    .limit(RECENT)
    .execute();
  const classes = await classNames(db, schoolId, rows);
  return rows.map((r) => ({
    kind: r.kind,
    id: r.id,
    name: r.name,
    exams: (r.exams ?? '').split(',').filter(Boolean).sort(),
    classes: classes.get(r.id) ?? [],
    usedAt: Number(r.usedAt),
    questions: Number(r.questions),
    mine: Boolean(r.mine),
  }));
}

/** The names of the classes each test or online exam was for. */
async function classNames(
  db: TenantDb,
  schoolId: string,
  rows: readonly { id: string; kind: string }[],
): Promise<Map<string, string[]>> {
  const ids = (online: boolean) => [
    ...new Set(rows.filter((r) => (r.kind === 'online_exam') === online).map((r) => r.id)),
  ];
  const [tests, exams] = await Promise.all([
    inChunks(ids(false), (part) =>
      db.query
        .selectFrom('class_test_classes as x')
        .innerJoin('school_classes as k', 'k.id', 'x.class_id')
        .select(['x.test_id as id', 'k.name'])
        .where('x.school_id', '=', schoolId)
        .where('k.school_id', '=', schoolId)
        .where('x.test_id', 'in', part)
        .orderBy('k.name')
        .execute(),
    ),
    inChunks(ids(true), (part) =>
      db.query
        .selectFrom('exam_classes as x')
        .innerJoin('school_classes as k', 'k.id', 'x.class_id')
        .select(['x.exam_id as id', 'k.name'])
        .where('x.school_id', '=', schoolId)
        .where('k.school_id', '=', schoolId)
        .where('x.exam_id', 'in', part)
        .orderBy('k.name')
        .execute(),
    ),
  ]);
  const out = new Map<string, string[]>();
  for (const { id, name } of [...tests, ...exams]) out.set(id, [...(out.get(id) ?? []), name]);
  return out;
}
