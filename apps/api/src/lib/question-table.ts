import type { TenantDb } from '@kiwiteach/db';
import { QUESTION_KINDS, type QuestionTableQuery } from '@kiwiteach/shared';
import type * as z from 'zod';
import { ApiError } from '../errors';
import { QUESTION_COLUMNS, toBankQuestion } from './bank-question';
import { gapCondition } from './question-gaps';

/** The operators' question table: filters, a page of rows, one row. */

export const TABLE_COLUMNS = [
  ...QUESTION_COLUMNS,
  'ch.id as live_chapter_id',
  'ch.name as live_chapter_name',
  'ch.subject_name as live_subject_name',
  'ch.class_name as live_class_name',
  'q.chapter_name',
  'q.subject_name',
  'q.time_to_solve',
  'q.quality_rating',
  'q.source_figure_url',
  'q.student_batch',
  'q.retired_at',
] as const;

type Filters = z.output<typeof QuestionTableQuery>;

function base(db: TenantDb) {
  return db.query
    .selectFrom('question_bank_neet as q')
    .leftJoin('chapters as ch', 'ch.id', 'q.chapter_id');
}

/** The filtered query; questions without a live chapter only with the "chapter" gap. */
export function filtered(db: TenantDb, f: Filters) {
  const gaps = f.gaps ?? [];
  let query = base(db);
  if (gaps.includes('chapter')) {
    query = query.where('ch.id', 'is', null);
  } else if (f.collectionId) {
    query = query.where('ch.kb_id', '=', f.collectionId);
  } else {
    throw new ApiError(400, 'collection_required', 'Pick a collection.', {
      details: { collectionId: ['Pick a collection, or the "no chapter" gap.'] },
    });
  }
  if (f.chapterId) query = query.where('q.chapter_id', '=', f.chapterId);
  if (f.subject) {
    const subject = f.subject;
    query = query.where((eb) =>
      eb.or([eb('ch.subject_name', '=', subject), eb('q.subject_name', '=', subject)]),
    );
  }
  if (f.difficulty) query = query.where('q.difficulty', '=', f.difficulty);
  if (f.kind) {
    query =
      f.kind === 'other'
        ? query.where((eb) =>
            eb.or([
              eb('q.question_type', 'is', null),
              eb('q.question_type', 'not in', Object.values(QUESTION_KINDS).flat()),
            ]),
          )
        : query.where('q.question_type', 'in', [...QUESTION_KINDS[f.kind]]);
  }
  if (f.q) {
    const words = f.q;
    query = query.where((eb) =>
      eb.or([eb('q.id', '=', words), eb('q.question_text', 'like', `%${words}%`)]),
    );
  }
  if (!f.retired) query = query.where('q.retired_at', 'is', null);
  for (const gap of gaps) {
    if (gap !== 'chapter') query = query.where(gapCondition(gap));
  }
  return query;
}

type Row = Awaited<ReturnType<typeof rowQuery>>[number];

function rowQuery(db: TenantDb, f: Filters) {
  return filtered(db, f)
    .select(TABLE_COLUMNS)
    .orderBy('q.created_at')
    .orderBy('q.id')
    .limit(f.pageSize)
    .offset((f.page - 1) * f.pageSize)
    .execute();
}

export function toTableRow(r: Row) {
  return {
    question: toBankQuestion(r),
    chapterName: r.live_chapter_name,
    subjectName: r.live_subject_name ?? r.subject_name,
    className: r.live_class_name,
    orphan: r.live_chapter_id === null,
    storedChapterName: r.chapter_name,
    storedSubjectName: r.subject_name,
    timeToSolve: r.time_to_solve,
    qualityRating: r.quality_rating,
    sourceFigureUrl: r.source_figure_url,
    studentBatch: r.student_batch,
    retired: r.retired_at !== null,
    createdAt: r.created_at,
  };
}

export async function tablePage(db: TenantDb, f: Filters) {
  const [rows, count] = await Promise.all([
    rowQuery(db, f),
    filtered(db, f)
      .select((eb) => eb.fn.countAll<number>().as('n'))
      .executeTakeFirstOrThrow(),
  ]);
  return { rows: rows.map(toTableRow), total: Number(count.n), page: f.page, pageSize: f.pageSize };
}

/** One question as a table row, or 404. */
export async function tableRow(db: TenantDb, questionId: string) {
  const row = await base(db)
    .select(TABLE_COLUMNS)
    .where('q.id', '=', questionId)
    .executeTakeFirst();
  if (!row) throw new ApiError(404, 'question_not_found', 'Question not found.');
  return toTableRow(row);
}
