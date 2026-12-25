import type { TenantDb } from '@kiwiteach/db';
import { DIFFICULTIES, STYLE_KINDS } from '@kiwiteach/shared';
import { sql } from 'kysely';
import * as z from 'zod';
import {
  currentSyllabusSql,
  fromStoreDifficulty,
  LIVE_STATUS,
  storeType,
  toStoreDifficulty,
} from '../../lib/bank-store';
import { bank } from '../../lib/class-test';
import { examIn, PAPER_EXAMS } from '../../lib/exam-paper';
import { classFilter, likeText as like, parseQuery, subjectFilter, wordFilter } from './bank-match';
import { readTool, shortStem } from './types';

/** Question bank tools: the chapters a school may use, and searching their questions. */

const MAX_CHAPTERS = 60;
const MAX_QUESTIONS = 10;

export const listChapters = readTool({
  name: 'list_chapters',
  kind: 'read',
  permission: 'questions.read',
  description:
    "Lists chapters in the school's question bank with how many questions each has. Use it to find a chapter id before searching questions or making a test. The bank has a collection for each exam (NEET, JEE Main, JEE Advanced, IISER), so the same chapter can be in several: filter by exam when the teacher names one, and by words in the chapter name, the subject or the class. For a whole exam paper do not list chapters: call create_class_test with exam. If nothing matches it returns the school's classes and subjects to choose from.",
  parameters: {
    type: 'object',
    properties: {
      query: {
        type: 'string',
        description:
          'Words in the chapter name, subject or class, e.g. "optics" or "plus 1 physics"',
      },
      exam: { type: 'string', enum: [...PAPER_EXAMS], description: "The exam's collection" },
      subject: { type: 'string', description: 'e.g. "Physics", "Chemistry", "Botany", "Zoology"' },
      className: { type: 'string', description: 'e.g. "Plus 1" (class 11) or "Plus 2" (class 12)' },
    },
  },
  args: z.object({
    query: z.string().max(80).optional(),
    exam: z.string().max(40).optional(),
    subject: z.string().max(60).optional(),
    className: z.string().max(40).optional(),
  }),
  async run({ db, schoolId }, args) {
    // "neet physics": the exam is a collection, not a word in the chapter's name.
    const exam = examIn(`${args.exam ?? ''} ${args.query ?? ''}`);
    const asked = parseQuery((args.query ?? '').replace(EXAM_WORDS, ' '));
    const subject = args.subject?.trim() || asked.subject?.phrase;
    const className = args.className?.trim() || asked.klass?.phrase;
    let q = bank(db, schoolId).leftJoin('questions as q', (j) =>
      j.onRef('q.chapter_id', '=', 'c.id').on('q.status', '=', LIVE_STATUS).on(currentSyllabusSql),
    );
    if (exam) q = q.where('c.kb_name', '=', exam);
    if (subject) q = q.where(subjectFilter(subject));
    if (className) q = q.where(classFilter(className));
    for (const word of asked.words) q = q.where(wordFilter(word));
    const rows = await q
      .select((eb) => [
        'c.id',
        'c.name',
        'c.kb_name',
        'c.class_name',
        'c.subject_name',
        eb.fn.count<number>('q.id').as('questions'),
      ])
      .groupBy('c.id')
      .orderBy('c.class_name')
      .orderBy('c.subject_name')
      .orderBy(sql`coalesce(c.chapter_number, 9999)`)
      .limit(MAX_CHAPTERS + 1)
      .execute();
    const used = [
      exam,
      subject && `subject ${subject}`,
      className && `class ${className}`,
      asked.words.length > 0 && `"${asked.words.join(' ')}"`,
    ].filter(Boolean);
    const detail = used.join(' · ') || 'all chapters';
    if (rows.length === 0)
      return { count: 0, detail, data: await nothingFound(db, schoolId, used) };
    return {
      count: Math.min(rows.length, MAX_CHAPTERS),
      detail,
      data: {
        chapters: rows.slice(0, MAX_CHAPTERS).map((r) => ({
          chapterId: r.id,
          name: r.name,
          exam: r.kb_name,
          className: r.class_name,
          subject: r.subject_name,
          questions: Number(r.questions),
        })),
        more: rows.length > MAX_CHAPTERS,
        // Too many to list: what there is in all, so nobody takes the first few for everything.
        ...(rows.length > MAX_CHAPTERS && {
          note: 'Only the first chapters are listed. "bank" is everything the school has; list again with an exam, subject or class to see the rest.',
          bank: await bankTotals(db, schoolId),
        }),
        // The store starts empty (decision 0028): chapters exist before questions.
        ...(rows.every((r) => Number(r.questions) === 0) && {
          note: 'These chapters have no questions yet. Tell the teacher plainly that the question bank is still being filled; do not make up questions or ids.',
        }),
      },
    };
  },
});

const EXAM_WORDS = /\b(neet|jee|iit|mains?|adv\w*|iiser|iat|ug)\b/gi;

/** Live questions per exam and subject in the banks the school may use. */
async function bankTotals(db: TenantDb, schoolId: string) {
  const rows = await bank(db, schoolId)
    .innerJoin('questions as q', 'q.chapter_id', 'c.id')
    .where('q.status', '=', LIVE_STATUS)
    .where(currentSyllabusSql)
    .select((eb) => ['c.kb_name', 'c.subject_name', eb.fn.countAll<number>().as('n')])
    .groupBy(['c.kb_name', 'c.subject_name'])
    .orderBy('c.kb_name')
    .limit(60)
    .execute();
  return rows.map((r) => ({ exam: r.kb_name, subject: r.subject_name, questions: Number(r.n) }));
}

/**
 * No chapter matched: what the school does have, so the model can retry with
 * the bank's own names or ask the teacher, or, with no bank at all, say so.
 */
export async function nothingFound(db: TenantDb, schoolId: string, used: unknown[]) {
  const rows = await bank(db, schoolId)
    .select((eb) => [
      'c.kb_name',
      'c.class_name',
      'c.subject_name',
      eb.fn.countAll<number>().as('n'),
    ])
    .groupBy(['c.kb_name', 'c.class_name', 'c.subject_name'])
    .orderBy('c.class_name')
    .orderBy('c.subject_name')
    .limit(80)
    .execute();
  if (rows.length === 0) {
    return {
      chapters: [],
      error: 'no_question_bank',
      message:
        "This school has no question bank yet, so there are no chapters or questions to use. Tell the teacher plainly that a KiwiTeach admin must add a question bank to the school's plan or grant one to the school. Do not make up chapters, ids or questions.",
    };
  }
  const uniq = (xs: (string | null)[]) => [...new Set(xs.filter((x): x is string => !!x))];
  return {
    chapters: [],
    note: `No chapter matched ${used.join(', ') || 'that'}. Retry list_chapters with a class and subject from "available" (their names are exactly as listed: e.g. class 11 is "Plus 1", class 12 is "Plus 2", Biology is Botany and Zoology), or ask the teacher which one they mean. Never make up chapter ids.`,
    available: {
      exams: uniq(rows.map((r) => r.kb_name)),
      classes: uniq(rows.map((r) => r.class_name)),
      subjects: uniq(rows.map((r) => r.subject_name)),
      chapters: rows.reduce((n, r) => n + Number(r.n), 0),
    },
  };
}

export const searchQuestions = readTool({
  name: 'search_questions',
  kind: 'read',
  permission: 'questions.read',
  description:
    'Searches the questions of one chapter of the question bank. Returns how many match, a few question ids with a short start of each, and the Easy/Medium/Hard mix. Get the chapter id from list_chapters.',
  parameters: {
    type: 'object',
    properties: {
      chapterId: { type: 'string' },
      difficulty: { type: 'string', enum: [...DIFFICULTIES] },
      type: {
        type: 'string',
        enum: [...STYLE_KINDS],
        description: 'numeric: answered with a number; multi: one or more options are right',
      },
      topic: { type: 'string', description: 'Words in the question or its topic tag' },
    },
    required: ['chapterId'],
  },
  args: z.object({
    chapterId: z.string().min(1).max(64),
    difficulty: z.enum(DIFFICULTIES).optional(),
    type: z.enum(STYLE_KINDS).optional(),
    topic: z.string().max(80).optional(),
  }),
  async run({ db, schoolId }, { chapterId, difficulty, type, topic }) {
    let q = bank(db, schoolId)
      .innerJoin('questions as q', 'q.chapter_id', 'c.id')
      .where('c.id', '=', chapterId)
      .where('q.status', '=', LIVE_STATUS)
      .where(currentSyllabusSql);
    if (type) q = q.where('q.question_type', '=', storeType(type));
    if (topic?.trim()) {
      const words = like(topic);
      q = q.where((eb) => eb.or([eb('q.stem', 'like', words), eb('q.topic', 'like', words)]));
    }
    const mix = await q
      .select((eb) => ['q.difficulty', eb.fn.countAll<number>().as('n')])
      .groupBy('q.difficulty')
      .execute();
    if (difficulty) q = q.where('q.difficulty', '=', toStoreDifficulty(difficulty));
    const [chapter, rows] = await Promise.all([
      bank(db, schoolId).select('c.name').where('c.id', '=', chapterId).executeTakeFirst(),
      q
        .select(['q.id', 'q.difficulty', 'q.question_type', 'q.stem'])
        .orderBy('q.created_at')
        .limit(MAX_QUESTIONS)
        .execute(),
    ]);
    if (!chapter) return { count: 0, data: { error: 'chapter_not_found' } };
    const byDifficulty = Object.fromEntries(
      mix.map((m) => [fromStoreDifficulty(m.difficulty) ?? 'Unrated', m.n]),
    );
    const total = difficulty
      ? (byDifficulty[difficulty] ?? 0)
      : mix.reduce((n, m) => n + Number(m.n), 0);
    return {
      count: Number(total),
      detail: chapter.name,
      data: {
        chapter: chapter.name,
        total: Number(total),
        byDifficulty,
        questions: rows.map((r) => ({
          id: r.id,
          difficulty: fromStoreDifficulty(r.difficulty),
          type: r.question_type,
          stem: shortStem(r.stem),
        })),
      },
    };
  },
});
