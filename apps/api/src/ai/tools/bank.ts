import { DIFFICULTIES, QUESTION_KINDS } from '@kiwiteach/shared';
import { sql } from 'kysely';
import * as z from 'zod';
import { bank } from '../../lib/class-test';
import { readTool, shortStem } from './types';

/** Question bank tools: the chapters a school may use, and searching their questions. */

const MAX_CHAPTERS = 60;
const MAX_QUESTIONS = 10;
const like = (text: string) => `%${text.replace(/[%_]/g, ' ').trim()}%`;

export const listChapters = readTool({
  name: 'list_chapters',
  kind: 'read',
  permission: 'questions.read',
  description:
    "Lists chapters in the school's question bank with how many questions each has. Use it to find a chapter id before searching questions or making a test. Filter by words in the chapter name, the subject or the class.",
  parameters: {
    type: 'object',
    properties: {
      query: { type: 'string', description: 'Words in the chapter name, e.g. "optics"' },
      subject: { type: 'string', description: 'e.g. "Physics"' },
      className: { type: 'string', description: 'e.g. "Class 11"' },
    },
  },
  args: z.object({
    query: z.string().max(80).optional(),
    subject: z.string().max(60).optional(),
    className: z.string().max(40).optional(),
  }),
  async run({ db, schoolId }, { query, subject, className }) {
    let q = bank(db, schoolId).leftJoin('question_bank_neet as q', 'q.chapter_id', 'c.id');
    if (query?.trim()) q = q.where('c.name', 'like', like(query));
    if (subject?.trim()) q = q.where('c.subject_name', 'like', like(subject));
    if (className?.trim()) q = q.where('c.class_name', 'like', like(className));
    const rows = await q
      .select((eb) => [
        'c.id',
        'c.name',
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
    return {
      count: Math.min(rows.length, MAX_CHAPTERS),
      detail: query ?? subject ?? className ?? null,
      data: {
        chapters: rows.slice(0, MAX_CHAPTERS).map((r) => ({
          chapterId: r.id,
          name: r.name,
          className: r.class_name,
          subject: r.subject_name,
          questions: Number(r.questions),
        })),
        more: rows.length > MAX_CHAPTERS,
      },
    };
  },
});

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
      type: { type: 'string', enum: Object.keys(QUESTION_KINDS) },
      topic: { type: 'string', description: 'Words in the question or its topic tag' },
    },
    required: ['chapterId'],
  },
  args: z.object({
    chapterId: z.string().min(1).max(64),
    difficulty: z.enum(DIFFICULTIES).optional(),
    type: z.enum(['mcq', 'assertion', 'matching', 'statements']).optional(),
    topic: z.string().max(80).optional(),
  }),
  async run({ db, schoolId }, { chapterId, difficulty, type, topic }) {
    let q = bank(db, schoolId)
      .innerJoin('question_bank_neet as q', 'q.chapter_id', 'c.id')
      .where('c.id', '=', chapterId);
    if (type) q = q.where('q.question_type', 'in', [...QUESTION_KINDS[type]]);
    if (topic?.trim()) {
      const words = like(topic);
      q = q.where((eb) =>
        eb.or([eb('q.question_text', 'like', words), eb('q.topic_tag', 'like', words)]),
      );
    }
    const mix = await q
      .select((eb) => ['q.difficulty', eb.fn.countAll<number>().as('n')])
      .groupBy('q.difficulty')
      .execute();
    if (difficulty) q = q.where('q.difficulty', '=', difficulty);
    const [chapter, rows] = await Promise.all([
      bank(db, schoolId).select('c.name').where('c.id', '=', chapterId).executeTakeFirst(),
      q
        .select(['q.id', 'q.difficulty', 'q.question_type', 'q.question_text'])
        .orderBy('q.created_at')
        .limit(MAX_QUESTIONS)
        .execute(),
    ]);
    if (!chapter) return { count: 0, data: { error: 'chapter_not_found' } };
    const byDifficulty = Object.fromEntries(mix.map((m) => [m.difficulty ?? 'Unrated', m.n]));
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
          difficulty: r.difficulty,
          type: r.question_type,
          stem: shortStem(r.question_text),
        })),
      },
    };
  },
});
