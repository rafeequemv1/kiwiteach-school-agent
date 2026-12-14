import type { TenantDb } from '@kiwiteach/db';
import { IMPORT_TYPES, type ImportBody, stemHash } from '@kiwiteach/shared';
import type { Compilable } from 'kysely';
import type * as z from 'zod';
import { ApiError } from '../errors';
import { chapterPlaces, metaSql, newQuestionValues } from './bank-store';
import { inChunks } from './chunks';

/**
 * Bulk import into one collection (decision 0016). Rows arrive already
 * checked by the browser's preview; the server checks again, skips stems the
 * collection already has (so a chunk sent twice adds nothing), and inserts in
 * statements small enough for D1's 100 bound values. Imported questions have
 * no review, so they wait in the review queue like any other.
 */

type Rows = z.output<typeof ImportBody>['rows'];

/** Values bound per inserted question (bank-store newQuestionValues). */
const BOUND_PER_ROW = 23;
/** D1 allows 100 bound values per statement. */
export const ROWS_PER_INSERT = Math.floor(100 / BOUND_PER_ROW);

/** Hashes among `hashes` that a question in use in the collection already has. */
export async function existingHashes(db: TenantDb, kbId: string, hashes: readonly string[]) {
  const unique = [...new Set(hashes)];
  const rows = await inChunks(
    unique,
    (part) =>
      db.query
        .selectFrom('questions as q')
        .innerJoin('chapters as c', 'c.id', 'q.chapter_id')
        .select(metaSql('stem_hash').as('stem_hash'))
        .where('c.kb_id', '=', kbId)
        .where('q.status', '!=', 'retired')
        .where(metaSql('stem_hash'), 'in', part)
        .execute(),
    89,
  );
  return new Set(rows.map((r) => r.stem_hash).filter((h): h is string => h !== null));
}

export async function importRows(
  db: TenantDb,
  kbId: string,
  rows: Rows,
  userId: string,
  format: string,
): Promise<{ inserted: number; skippedDuplicates: number }> {
  const chapterIds = [...new Set(rows.map((r) => r.chapterId))];
  const chapters = await inChunks(chapterIds, (part) =>
    db.query
      .selectFrom('chapters as c')
      .select(['c.id', 'c.name', 'c.subject_name', 'c.class_name'])
      .where('c.kb_id', '=', kbId)
      .where('c.id', 'in', part)
      .execute(),
  );
  const byId = new Map(chapters.map((ch) => [ch.id, ch]));
  const missing = chapterIds.filter((id) => !byId.has(id));
  if (missing.length > 0) {
    throw new ApiError(404, 'import_chapter_not_found', 'A chapter is not in this collection.', {
      details: { chapterId: missing.slice(0, 5) },
    });
  }

  const hashed = rows.map((r) => ({ row: r, hash: stemHash(r.questionText) }));
  const seen = await existingHashes(
    db,
    kbId,
    hashed.map((h) => h.hash),
  );
  const fresh = hashed.filter(({ hash }) => {
    if (seen.has(hash)) return false;
    seen.add(hash);
    return true;
  });

  const places = await chapterPlaces(db, chapterIds);
  const writes: Compilable<unknown>[] = [];
  const values = fresh.flatMap(({ row, hash }) => {
    const place = places.get(row.chapterId);
    if (!place) return [];
    const id = crypto.randomUUID();
    if (row.source) {
      writes.push(
        db.query
          .insertInto('question_tags')
          .values({ question_id: id, tag: row.source.slice(0, 100) }),
      );
    }
    return [
      newQuestionValues(
        id,
        {
          questionText: row.questionText,
          options: row.options,
          correctIndex: row.correctIndex,
          difficulty: row.difficulty,
          questionType: IMPORT_TYPES[row.type],
          explanation: row.explanation || null,
          figureUrl: row.figureUrl,
          topicTag: row.topic || null,
          visualType: row.figureUrl ? 'figure' : 'none',
          source: 'import',
          meta: { stem_hash: hash, import_format: format, student_batch: 'regular' },
        },
        { ...place, chapterId: row.chapterId },
        userId,
      ),
    ];
  });
  const inserts: Compilable<unknown>[] = [];
  for (let i = 0; i < values.length; i += ROWS_PER_INSERT) {
    inserts.push(db.query.insertInto('questions').values(values.slice(i, i + ROWS_PER_INSERT)));
  }
  await db.batch([...inserts, ...writes]);
  return { inserted: values.length, skippedDuplicates: rows.length - values.length };
}
