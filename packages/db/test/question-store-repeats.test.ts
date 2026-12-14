import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import { createLegacyPyqTable } from './helpers';

// Migration 0094 on a repeated number: same subject and answer is one question
// uploaded twice (the $-delimited version is kept, else the earliest); a
// different subject or answer is a different question, renumbered as a draft.

const db = env.DB;
const BASE = Date.parse('2024-05-01T10:00:00Z');

// [name, subject, number, answer index, stem]
const ROWS = [
  ['a', 'Physics', 1, 0, 'Raw \\frac{1}{2} first'],
  ['b', 'Physics', 1, 1, 'Delimited $x$ but another answer'],
  ['c', 'Chemistry', 1, 0, 'Another subject'],
  ['d', 'Physics', 2, 2, 'Raw x older'],
  ['e', 'Physics', 2, 2, 'Delimited $x$ newer'],
  ['f', 'Physics', 3, 0, 'Raw y older'],
  ['g', 'PHYSICS', 3, 0, 'Raw y newer'],
] as const;
const ids = new Map<string, string>();

beforeAll(async () => {
  await createLegacyPyqTable();
  await db.batch(
    ROWS.map(([name, subject, number, index, stem], k) => {
      const id = crypto.randomUUID();
      ids.set(name, id);
      const at = new Date(BASE + k * 1000).toISOString();
      return db
        .prepare(
          `insert into pyq_questions_neet (id, created_at, updated_at, question_text, options,
             correct_index, question_type, subject_name, year, metadata, question_format,
             sample_key, tags)
           values (?, ?, ?, ?, ?, ?, 'mcq', ?, 2013, ?, 'text', 0.5, '[]')`,
        )
        .bind(
          id,
          at,
          at,
          stem,
          JSON.stringify(['p', 'q', 'r', 's']),
          index,
          subject,
          JSON.stringify({ source_question_number: number }),
        );
    }),
  );
  const m = env.MIGRATIONS.find((x) => x.name.startsWith('0094_'));
  if (!m) throw new Error('migration 0094 is missing');
  await db.batch(m.queries.map((q) => db.prepare(q)));
});

describe('migration 0094: repeated question numbers', () => {
  it('retires second uploads and renumbers different questions', async () => {
    const { results } = await db
      .prepare(
        `select q.id, q.status, q.duplicate_of,
           (select question_number from paper_questions where question_id = q.id) number
         from questions q`,
      )
      .all<{ id: string; status: string; duplicate_of: string | null; number: number | null }>();
    const by = (name: string) => results.find((r) => r.id === ids.get(name));
    expect(results).toHaveLength(7);
    expect(by('a')).toMatchObject({ number: 1, status: 'verified', duplicate_of: null });
    expect(by('b')).toMatchObject({ number: 4, status: 'draft', duplicate_of: null });
    expect(by('c')).toMatchObject({ number: 5, status: 'draft', duplicate_of: null });
    // The $-delimited version wins even though it came later.
    expect(by('e')).toMatchObject({ number: 2, status: 'verified', duplicate_of: null });
    expect(by('d')).toMatchObject({ number: null, status: 'retired', duplicate_of: ids.get('e') });
    // Neither has delimiters: the earliest wins (subject case ignored).
    expect(by('f')).toMatchObject({ number: 3, status: 'verified', duplicate_of: null });
    expect(by('g')).toMatchObject({ number: null, status: 'retired', duplicate_of: ids.get('f') });
  });
});
