import type { TenantDb } from '@kiwiteach/db';
import { DIFFICULTIES } from '@kiwiteach/shared';
import { type SqlBool, sql } from 'kysely';
import { ApiError } from '../errors';
import { currentSyllabusSql, LIVE_STATUS, storeType, toStoreDifficulty } from './bank-store';
import { bank } from './class-test';
import { usesOf } from './question-usage';
import { oneOptionSql } from './question-view';
import { excludedFor } from './syllabus';

/**
 * Whole exam papers from the question bank: "a full NEET paper" is 45 questions
 * each of Physics, Chemistry, Botany and Zoology, spread over the chapters.
 * The assistant only names the exam; the picking is done here.
 */

/** `one`: one right option; `number`: answered with a number; `any`: every kind. */
type Kinds = 'one' | 'number' | 'any';

interface Part {
  name: string;
  /** The bank's subject names it draws from. */
  subjects: string[];
  count: number;
  kinds: Kinds;
}

const part = (name: string, count: number, kinds: Kinds, subjects = [name]): Part => ({
  name,
  subjects,
  count,
  kinds,
});

const jeeMain = (name: string) => [part(name, 20, 'one'), part(name, 5, 'number')];

/** The exams a whole paper can be made for; the key is the collection's name in the bank. */
export const EXAM_PAPERS = {
  NEET: ['Physics', 'Chemistry', 'Botany', 'Zoology'].map((s) => part(s, 45, 'one')),
  'JEE Main': ['Physics', 'Chemistry', 'Mathematics'].flatMap(jeeMain),
  'JEE Advanced': ['Physics', 'Chemistry', 'Mathematics'].map((s) => part(s, 16, 'any')),
  IISER: [
    part('Biology', 15, 'one', ['Botany', 'Zoology']),
    ...['Chemistry', 'Mathematics', 'Physics'].map((s) => part(s, 15, 'one')),
  ],
} as const satisfies Record<string, readonly Part[]>;

export type PaperExam = keyof typeof EXAM_PAPERS;
export const PAPER_EXAMS = Object.keys(EXAM_PAPERS) as [PaperExam, ...PaperExam[]];

/** The exam a teacher (or the model) named, or null: "NEET UG", "jee mains", "IAT". */
export function examIn(text: string): PaperExam | null {
  if (/\bneet\b/i.test(text)) return 'NEET';
  if (/\bjee[\s-]*adv\w*|\badvanced\b/i.test(text)) return 'JEE Advanced';
  if (/\b(iit[\s-]*)?jee\b/i.test(text)) return 'JEE Main';
  if (/\b(iiser|iat)\b/i.test(text)) return 'IISER';
  return null;
}

export interface PaperAsk {
  exam: PaperExam;
  /** Questions in all; the exam's own number when left out. */
  questions?: number | null | undefined;
  /** Only these subjects, e.g. ["Physics"]. */
  subjects?: readonly string[] | null | undefined;
  /** Only questions the school has never used. */
  fresh?: boolean | undefined;
}

const isBiology = (s: string) => /^bio/i.test(s.trim());

/** The paper's parts for what was asked, scaled so their counts add up to the total. */
export function partsFor({ exam, questions, subjects }: PaperAsk): Part[] {
  const all: readonly Part[] = EXAM_PAPERS[exam];
  const wanted = (subjects ?? []).map((s) => s.trim().toLowerCase()).filter(Boolean);
  const parts =
    wanted.length === 0
      ? [...all]
      : all.filter((p) =>
          wanted.some(
            (w) =>
              p.name.toLowerCase().startsWith(w.slice(0, 4)) ||
              p.subjects.some((s) => s.toLowerCase().startsWith(w.slice(0, 4))) ||
              (isBiology(w) && p.subjects.some((s) => s === 'Botany' || s === 'Zoology')),
          ),
        );
  if (parts.length === 0) {
    throw new ApiError(400, 'invalid_input', `${exam} has no such subject.`);
  }
  const own = parts.reduce((n, p) => n + p.count, 0);
  const total = questions ?? own;
  // Largest remainders, so 20 questions over four subjects is 5 each and nothing is lost.
  const shares = parts.map((p) => (p.count * total) / own);
  const counts = shares.map(Math.floor);
  let left = total - counts.reduce((a, b) => a + b, 0);
  const order = shares
    .map((s, i) => ({ i, rest: s - Math.floor(s) }))
    .sort((a, b) => b.rest - a.rest || a.i - b.i);
  for (const { i } of order) {
    if (left <= 0) break;
    counts[i] = (counts[i] ?? 0) + 1;
    left--;
  }
  return parts.flatMap((p, i) => (counts[i] ? [{ ...p, count: counts[i] ?? 0 }] : []));
}

function partQuery(db: TenantDb, schoolId: string, { exam, fresh }: PaperAsk, p: Part) {
  let q = bank(db, schoolId)
    .innerJoin('questions as q', 'q.chapter_id', 'c.id')
    .where('c.kb_name', '=', exam)
    .where('c.subject_name', 'in', p.subjects)
    .where('q.status', '=', LIVE_STATUS)
    .where(currentSyllabusSql)
    .where((eb) => eb.not(eb.exists(excludedFor(db, schoolId, null))));
  if (fresh) q = q.where((eb) => eb.not(eb.exists(usesOf(db, schoolId))));
  if (p.kinds === 'one') q = q.where(oneOptionSql);
  if (p.kinds === 'number') q = q.where('q.question_type', '=', storeType('numeric'));
  return q;
}

/** Every matching question was used before, and the teacher asked for new ones only. */
export const noFresh = () =>
  new ApiError(
    409,
    'no_fresh_questions',
    'Every matching question was used before. Tell the teacher to switch off "Fresh questions only" below the message box to use questions again.',
  );

/** How many questions each subject would get, for the approval card; 404 when the bank has none. */
export async function planPaper(db: TenantDb, schoolId: string, ask: PaperAsk) {
  const bySubject = new Map<string, number>();
  for (const p of partsFor(ask)) {
    const { n } = await partQuery(db, schoolId, ask, p)
      .select((eb) => eb.fn.countAll<number>().as('n'))
      .executeTakeFirstOrThrow();
    const got = Math.min(p.count, Number(n));
    if (got > 0) bySubject.set(p.name, (bySubject.get(p.name) ?? 0) + got);
  }
  if (bySubject.size === 0) {
    if (ask.fresh) throw noFresh();
    throw new ApiError(
      404,
      'no_questions',
      `The school's question bank has no ${ask.exam} questions for that.`,
    );
  }
  return [...bySubject].map(([name, count]) => ({ name, count }));
}

export interface DifficultyMix {
  easy: number;
  medium: number;
  hard: number;
}

/** `count` split by the mix, as [difficulty or null, how many]. */
export function splitCount(count: number, mix: DifficultyMix | null | undefined) {
  const total = mix ? mix.easy + mix.medium + mix.hard : 0;
  if (!mix || total <= 0) return [{ difficulty: null, count }];
  const easy = Math.round((count * mix.easy) / total);
  const hard = Math.min(count - easy, Math.round((count * mix.hard) / total));
  const parts = [easy, count - easy - hard, hard];
  return DIFFICULTIES.flatMap((difficulty, i) =>
    (parts[i] ?? 0) > 0 ? [{ difficulty, count: parts[i] ?? 0 }] : [],
  );
}

/** Takes from each chapter in turn, so a paper covers the syllabus instead of the biggest chapters. */
export function spread(rows: readonly { id: string; chapter: string }[], count: number): string[] {
  const piles = new Map<string, string[]>();
  for (const r of rows) piles.set(r.chapter, [...(piles.get(r.chapter) ?? []), r.id]);
  const out: string[] = [];
  for (let round = 0; out.length < count; round++) {
    const before = out.length;
    for (const pile of piles.values()) {
      const id = pile[round];
      if (id && out.length < count) out.push(id);
    }
    if (out.length === before) break;
  }
  return out;
}

/** Rows read for each question wanted, so spread() has several chapters to choose from. */
const POOL = 12;

/**
 * The questions of a whole paper, subject by subject: ones the school has not
 * used first, spread over the chapters.
 */
export async function pickPaper(
  db: TenantDb,
  schoolId: string,
  ask: PaperAsk & { mix?: DifficultyMix | null | undefined },
): Promise<string[]> {
  const picked: string[] = [];
  for (const p of partsFor(ask)) {
    for (const { difficulty, count } of splitCount(p.count, ask.mix)) {
      let q = partQuery(db, schoolId, ask, p);
      if (difficulty) q = q.where('q.difficulty', '=', toStoreDifficulty(difficulty));
      const rows = await q
        .select((eb) => [
          'q.id',
          'c.id as chapter',
          eb
            .exists(
              eb
                .selectFrom('question_usage as u')
                .select('u.question_id')
                .where('u.school_id', '=', schoolId)
                .whereRef('u.question_id', '=', 'q.id'),
            )
            .$castTo<SqlBool>()
            .as('used'),
        ])
        .orderBy('used')
        .orderBy(sql`random()`)
        .limit(count * POOL)
        .execute();
      picked.push(...spread(rows, count));
    }
  }
  return [...new Set(picked)];
}
