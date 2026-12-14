import type { EmbeddingSource, TenantDb } from '@kiwiteach/db';
import { reservePlatformAiSpend, settlePlatformAiSpend } from '@kiwiteach/db';
import { type Embedder, embeddingCost, MAX_TEXTS, toBlob } from '../ai/embed';
import { chunk, inChunks } from './chunks';
import { optionTexts } from './question-store';

/**
 * Reading questions to embed from the three banks, and writing their
 * embeddings (migration 0064). Operators' scope only, except forgetEmbeddings,
 * which reviewers run when they correct a question.
 */

export interface EmbedRow {
  id: string;
  text: string;
  chapterId: string | null;
  subjectName: string | null;
}

interface RawRow {
  id: string;
  question_text: string;
  options: string | null;
  chapter_id: string | null;
  subject_name: string | null;
  choice_a?: string | null;
  choice_b?: string | null;
  choice_c?: string | null;
  choice_d?: string | null;
}

/** Options kept as strings or {text|html} objects (choices: the old split layout). */
export function optionList(options: string | null, choices: (string | null | undefined)[] = []) {
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(options ?? 'null');
  } catch {
    parsed = null;
  }
  if (Array.isArray(parsed) && parsed.length > 0) {
    return parsed.map((o) => {
      if (typeof o === 'string') return o;
      const obj = (o ?? {}) as { text?: unknown; html?: unknown };
      return String(obj.text ?? obj.html ?? '');
    });
  }
  return choices.filter((c): c is string => typeof c === 'string' && c !== '');
}

/** What is embedded: the stem and the options, without HTML tags. */
export function embedText(stem: string, options: readonly string[]): string {
  const clean = (s: string) =>
    s
      .replace(/<[^>]*>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  const opts = options.map(clean).filter(Boolean);
  return [clean(stem), opts.length > 0 ? `Options: ${opts.join(' | ')}` : '']
    .filter(Boolean)
    .join('\n')
    .slice(0, 2000);
}

/** cyrb53 as 14 hex digits: changes when the embedded text changes. */
export function textHash(text: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0');
}

const toRow = (r: RawRow): EmbedRow => ({
  id: r.id,
  text: embedText(
    r.question_text,
    optionList(r.options, [r.choice_a, r.choice_b, r.choice_c, r.choice_d]),
  ),
  chapterId: r.chapter_id,
  subjectName: r.subject_name,
});

/**
 * A source's questions, either the given ids or (with `missing`) up to
 * `limit` that have no embedding from `model` yet.
 */
export async function questionsToEmbed(
  db: TenantDb,
  source: EmbeddingSource,
  pick: { ids: readonly string[] } | { missing: string; limit: number },
): Promise<EmbedRow[]> {
  const q = db.query;
  const run = async (ids: readonly string[] | null, model: string | null, limit: number) => {
    if (source === 'bank') {
      let query = q
        .selectFrom('question_bank_neet as q')
        .leftJoin('chapters as c', 'c.id', 'q.chapter_id')
        .select((eb) => [
          'q.id',
          'q.question_text',
          'q.options',
          'q.chapter_id',
          eb.fn.coalesce('c.subject_name', 'q.subject_name').as('subject_name'),
        ])
        .where('q.retired_at', 'is', null);
      if (ids) query = query.where('q.id', 'in', [...ids]);
      if (model) {
        query = query.where((eb) =>
          eb.not(
            eb.exists(
              eb
                .selectFrom('question_embeddings as e')
                .select('e.question_id')
                .whereRef('e.question_id', '=', 'q.id')
                .where('e.source', '=', 'bank')
                .where('e.model', '=', model),
            ),
          ),
        );
      }
      return (await query.limit(limit).execute()) as RawRow[];
    }
    if (source === 'pyq') {
      // The question store's past-year questions (decision 0028).
      let query = q
        .selectFrom('questions as q')
        .select(['q.id', 'q.stem', 'q.options', 'q.chapter_id', 'q.subject'])
        .where('q.source', '=', 'pyq')
        .where('q.status', '!=', 'retired');
      if (ids) query = query.where('q.id', 'in', [...ids]);
      if (model) {
        query = query.where((eb) =>
          eb.not(
            eb.exists(
              eb
                .selectFrom('question_embeddings as e')
                .select('e.question_id')
                .whereRef('e.question_id', '=', 'q.id')
                .where('e.source', '=', 'pyq')
                .where('e.model', '=', model),
            ),
          ),
        );
      }
      const rows = await query.limit(limit).execute();
      return rows.map((r) => ({
        id: r.id,
        question_text: r.stem,
        options: JSON.stringify(optionTexts(r.options)),
        chapter_id: r.chapter_id,
        subject_name: r.subject,
      }));
    }
    let query = q
      .selectFrom('reference_questions as q')
      .select(['q.id', 'q.question_text', 'q.options', 'q.chapter_id', 'q.subject_name']);
    if (ids) query = query.where('q.id', 'in', [...ids]);
    if (model) {
      query = query.where((eb) =>
        eb.not(
          eb.exists(
            eb
              .selectFrom('question_embeddings as e')
              .select('e.question_id')
              .whereRef('e.question_id', '=', 'q.id')
              .where('e.source', '=', 'reference')
              .where('e.model', '=', model),
          ),
        ),
      );
    }
    return (await query.limit(limit).execute()) as RawRow[];
  };
  if ('ids' in pick) {
    const rows = await inChunks(pick.ids, (part) => run(part, null, part.length));
    return rows.map(toRow);
  }
  return (await run(null, pick.missing, pick.limit)).map(toRow);
}

/** Statement deleting the embeddings of questions that changed or went away. */
export function forgetEmbeddings(db: TenantDb, source: EmbeddingSource, ids: readonly string[]) {
  return db.query
    .deleteFrom('question_embeddings')
    .where('source', '=', source)
    .where('question_id', 'in', [...ids]);
}

export type EmbedOutcome = { embedded: number } | { refused: 'platform' };

/**
 * Embeds `rows` and stores the vectors, booking the cost against the
 * platform's monthly AI ceiling (operators' scope).
 */
export async function embedAndStore(
  db: TenantDb,
  embedder: Embedder,
  platformLimitMicros: number,
  source: EmbeddingSource,
  rows: readonly EmbedRow[],
): Promise<EmbedOutcome> {
  if (rows.length === 0) return { embedded: 0 };
  const texts = rows.map((r) => r.text);
  const cost = embeddingCost(texts);
  const reservation = await reservePlatformAiSpend(db, cost, platformLimitMicros);
  if ('refused' in reservation) return reservation;
  let vectors: Float32Array[] = [];
  try {
    for (const part of chunk(texts, MAX_TEXTS)) vectors.push(...(await embedder.embed(part)));
  } catch (err) {
    await settlePlatformAiSpend(db, reservation.month, cost, 0);
    throw err;
  }
  await settlePlatformAiSpend(db, reservation.month, cost, cost);
  const values = rows.map((r, i) => {
    const v = vectors[i] as Float32Array;
    return {
      source,
      question_id: r.id,
      chapter_id: r.chapterId,
      subject_name: r.subjectName?.slice(0, 200) ?? null,
      model: embedder.model,
      dims: v.length,
      vector: toBlob(v),
      text_hash: textHash(r.text),
      updated_at: Math.floor(Date.now() / 1000),
    };
  });
  vectors = [];
  // 9 values a row: 10 rows stay under D1's 100 bound values.
  await db.batch(
    chunk(values, 10).map((part) =>
      db.query
        .insertInto('question_embeddings')
        .values(part)
        .onConflict((oc) =>
          oc.columns(['source', 'question_id']).doUpdateSet((eb) => ({
            chapter_id: eb.ref('excluded.chapter_id'),
            subject_name: eb.ref('excluded.subject_name'),
            model: eb.ref('excluded.model'),
            dims: eb.ref('excluded.dims'),
            vector: eb.ref('excluded.vector'),
            text_hash: eb.ref('excluded.text_hash'),
            updated_at: eb.ref('excluded.updated_at'),
          })),
        ),
    ),
  );
  return { embedded: rows.length };
}

/** How many of a source's questions there are, and how many are embedded with `model`. */
export async function embeddingCounts(db: TenantDb, source: EmbeddingSource, model: string) {
  const embedded = db.query
    .selectFrom('question_embeddings')
    .select((eb) => eb.fn.countAll<number>().as('n'))
    .where('source', '=', source)
    .where('model', '=', model);
  const total =
    source === 'bank'
      ? db.query
          .selectFrom('question_bank_neet')
          .select((eb) => eb.fn.countAll<number>().as('n'))
          .where('retired_at', 'is', null)
      : source === 'pyq'
        ? db.query
            .selectFrom('questions')
            .select((eb) => eb.fn.countAll<number>().as('n'))
            .where('source', '=', 'pyq')
            .where('status', '!=', 'retired')
        : db.query
            .selectFrom('reference_questions')
            .select((eb) => eb.fn.countAll<number>().as('n'));
  const [t, e] = await Promise.all([
    total.executeTakeFirstOrThrow(),
    embedded.executeTakeFirstOrThrow(),
  ]);
  return { source, total: Number(t.n), embedded: Math.min(Number(t.n), Number(e.n)) };
}

/**
 * One backfill batch: embeds up to `batch` questions missing an embedding
 * with the current model. Used by the admin route and the background job.
 */
export async function backfillBatch(
  db: TenantDb,
  embedder: Embedder,
  platformLimitMicros: number,
  source: EmbeddingSource,
  batch: number,
): Promise<{ refused: 'platform' } | { embedded: number; remaining: number }> {
  const rows = await questionsToEmbed(db, source, { missing: embedder.model, limit: batch });
  const done = await embedAndStore(db, embedder, platformLimitMicros, source, rows);
  if ('refused' in done) return done;
  const left = await embeddingCounts(db, source, embedder.model);
  return { embedded: done.embedded, remaining: Math.max(0, left.total - left.embedded) };
}
