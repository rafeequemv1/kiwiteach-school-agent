import type { TenantDb } from '@kiwiteach/db';
import { IMPORT_TYPES, type ImportBody, stemHash } from '@kiwiteach/shared';
import { sql } from 'kysely';
import type * as z from 'zod';
import { ApiError } from '../errors';
import { inChunks } from './chunks';

/**
 * Bulk import into one collection (decision 0016). Rows arrive already
 * checked by the browser's preview; the server checks again, skips stems the
 * collection already has (so a chunk sent twice adds nothing), and inserts in
 * statements small enough for D1's 100 bound values. Imported questions have
 * no review, so they wait in the review queue like any other.
 */

type Rows = z.output<typeof ImportBody>['rows'];

/** Values bound per inserted row; everything else is written as a literal. */
const BOUND_PER_ROW = 18;
/** D1 allows 100 bound values per statement. */
export const ROWS_PER_INSERT = Math.floor(100 / BOUND_PER_ROW);

/** Hashes among `hashes` that a question in use in the collection already has. */
export async function existingHashes(db: TenantDb, kbId: string, hashes: readonly string[]) {
  const unique = [...new Set(hashes)];
  const rows = await inChunks(
    unique,
    (part) =>
      db.query
        .selectFrom('question_bank_neet as q')
        .innerJoin('chapters as c', 'c.id', 'q.chapter_id')
        .select('q.stem_hash')
        .where('c.kb_id', '=', kbId)
        .where('q.retired_at', 'is', null)
        .where('q.stem_hash', 'in', part)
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

  const now = new Date().toISOString();
  const values = fresh.map(({ row, hash }) => {
    const ch = byId.get(row.chapterId);
    return {
      id: crypto.randomUUID(),
      chapter_id: row.chapterId,
      question_text: row.questionText,
      options: JSON.stringify(row.options),
      correct_index: row.correctIndex,
      difficulty: row.difficulty,
      question_type: IMPORT_TYPES[row.type],
      explanation: row.explanation || null,
      figure_url: row.figureUrl,
      topic_tag: row.topic || null,
      chapter_name: ch?.name ?? null,
      subject_name: ch?.subject_name ?? null,
      class_name: ch?.class_name ?? null,
      user_id: userId,
      created_at: now,
      sample_key: Math.random(),
      stem_hash: hash,
      // Literals: they do not count towards D1's bound values.
      source: sql.lit(`import:${format}`),
      tags: row.source ? JSON.stringify([row.source]) : sql.lit('[]'),
      option_image_urls: sql.lit('{}'),
      stem_image_urls: sql.lit('{}'),
      visual_type: sql.lit(row.figureUrl ? 'figure' : 'none'),
      student_batch: sql.lit('regular'),
      figure_high_density: sql.lit(0),
      concept_index: sql.lit(0),
      figure_layout: sql.lit('auto'),
    };
  });
  const inserts = [];
  for (let i = 0; i < values.length; i += ROWS_PER_INSERT) {
    inserts.push(
      db.query.insertInto('question_bank_neet').values(values.slice(i, i + ROWS_PER_INSERT)),
    );
  }
  await db.batch(inserts);
  return { inserted: fresh.length, skippedDuplicates: rows.length - fresh.length };
}
