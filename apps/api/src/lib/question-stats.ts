import type { TenantDb } from '@kiwiteach/db';
import {
  type QuestionStatsChapter,
  type QuestionStatsResponse,
  questionKind,
} from '@kiwiteach/shared';
import { sql } from 'kysely';
import { ApiError } from '../errors';
import { LIVE_STATUS } from './bank-store';

/** Counts of one bank's questions (Admin > Question DB); retired ones are left out. */
export async function questionStats(
  db: TenantDb,
  asked: string | undefined,
): Promise<QuestionStatsResponse> {
  const collections = (
    await db.query
      .selectFrom('knowledge_bases as k')
      .leftJoin('chapters as c', 'c.kb_id', 'k.id')
      .leftJoin('questions as q', (j) =>
        j.onRef('q.chapter_id', '=', 'c.id').on('q.status', '!=', 'retired'),
      )
      .select((eb) => ['k.id', 'k.name', eb.fn.count<number>('q.id').as('n')])
      .groupBy('k.id')
      .orderBy('n', 'desc')
      .orderBy('k.name')
      .execute()
  ).map((k) => ({ id: k.id, name: k.name, count: Number(k.n) }));
  const statuses = await db.query
    .selectFrom('questions as q')
    .where('q.status', 'in', [LIVE_STATUS, 'draft'])
    .select((eb) => ['q.status', eb.fn.countAll<number>().as('n')])
    .groupBy('q.status')
    .execute();
  const withStatus = (s: string) => Number(statuses.find((r) => r.status === s)?.n ?? 0);
  const all = { live: withStatus(LIVE_STATUS), drafts: withStatus('draft') };
  const picked = asked ? collections.find((k) => k.id === asked) : collections[0];
  if (asked && !picked) throw new ApiError(404, 'collection_not_found', 'Collection not found.');
  if (!picked) return { collections, all, collectionId: null, chapters: [], years: [] };

  const [chapters, groups, years] = await Promise.all([
    db.query
      .selectFrom('chapters as c')
      .select(['c.id', 'c.name', 'c.subject_name', 'c.class_name', 'c.status'])
      .where('c.kb_id', '=', picked.id)
      .orderBy('c.subject_name')
      .orderBy('c.class_name')
      .orderBy(sql`coalesce(c.chapter_number, 9999)`)
      .orderBy('c.name')
      .execute(),
    db.query
      .selectFrom('questions as q')
      .innerJoin('chapters as c', 'c.id', 'q.chapter_id')
      .where('c.kb_id', '=', picked.id)
      .where('q.status', '!=', 'retired')
      .select((eb) => [
        'c.id as chapterId',
        'q.source as source',
        'q.status as status',
        'q.question_type as type',
        'q.difficulty as difficulty',
        sql<'figure' | 'options' | 'text'>`case when q.images <> '[]' then 'figure'
          when q.options like '%"image_key"%' then 'options' else 'text' end`.as('visual'),
        eb.fn.countAll<number>().as('n'),
      ])
      .groupBy(['c.id', 'q.source', 'q.status', 'q.question_type', 'q.difficulty', 'visual'])
      .execute(),
    db.query
      .selectFrom('questions as q')
      .innerJoin('chapters as c', 'c.id', 'q.chapter_id')
      .where('c.kb_id', '=', picked.id)
      .where('q.status', '!=', 'retired')
      .where('q.source', '=', 'pyq')
      .where(sql<boolean>`json_extract(q.meta, '$.exam_year') is not null`)
      .select((eb) => [
        sql<number>`json_extract(q.meta, '$.exam_year')`.as('year'),
        'c.subject_name as subjectName',
        eb.fn.countAll<number>().as('n'),
      ])
      .groupBy(['year', 'c.subject_name'])
      .orderBy('year')
      .execute(),
  ]);

  const byId = new Map<string, QuestionStatsChapter>(
    chapters.map((c) => [
      c.id,
      {
        id: c.id,
        name: c.name,
        subjectName: c.subject_name,
        className: c.class_name,
        removed: c.status === 'removed',
        live: 0,
        review: 0,
        text: 0,
        figure: 0,
        options: 0,
        easy: 0,
        medium: 0,
        hard: 0,
        unrated: 0,
        sources: {},
        kinds: {},
      },
    ]),
  );
  for (const g of groups) {
    const c = byId.get(g.chapterId);
    if (!c) continue;
    const n = Number(g.n);
    c[g.status === LIVE_STATUS ? 'live' : 'review'] += n;
    c[g.visual] += n;
    c[g.difficulty ?? 'unrated'] += n;
    c.sources[g.source] = (c.sources[g.source] ?? 0) + n;
    const kind = questionKind(g.type);
    c.kinds[kind] = (c.kinds[kind] ?? 0) + n;
  }
  return {
    collections,
    all,
    collectionId: picked.id,
    chapters: [...byId.values()],
    years: years.map((y) => ({
      year: Number(y.year),
      subjectName: y.subjectName,
      count: Number(y.n),
    })),
  };
}
