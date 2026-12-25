import { type BankQuestion, type PaperQuestion, withoutAnswer } from '@kiwiteach/shared';
import type { Bindings } from '../env';
import type { AnswerKey, KeyEntry } from './grade';

/**
 * Exam papers and answer keys in R2, written once when an exam is published.
 * R2 serves any number of students at once, so starting an exam never loads a
 * whole paper out of D1. The "online-exams/" prefix is not in static.ts's
 * PUBLIC_BUCKETS, so these files are never served publicly.
 */

export interface StoredKey {
  /** Exams published before numeric and multi questions hold option indexes only. */
  answers: AnswerKey;
  /** Option counts, to refuse answers that point past the last option. */
  optionCounts: Record<string, number>;
  explanations: Record<string, string | null>;
  /** The explanations' diagrams, for the questions that have one. */
  explanationFigures?: Record<string, NonNullable<BankQuestion['explanationFigure']>>;
  /** Subject of each question, for the per-subject breakdown (exams published since 0009). */
  subjects?: Record<string, string | null>;
}

const paperPath = (examId: string) => `online-exams/${examId}/paper.json`;
const keyPath = (examId: string) => `online-exams/${examId}/key.json`;

/** What an answer is marked against, or null when the question cannot be marked. */
export function keyEntry(q: BankQuestion): KeyEntry | null {
  if (q.acceptedNumbers?.length) return { numbers: q.acceptedNumbers };
  if (q.acceptedOptions?.length) return { options: q.acceptedOptions };
  return q.correctIndex !== null && q.correctIndex < q.options.length ? q.correctIndex : null;
}

/** Splits questions into the paper students see and the key only the server reads. */
export function splitPaper(questions: readonly (BankQuestion & { subjectName?: string | null })[]) {
  const paper: PaperQuestion[] = [];
  const answers: Record<string, KeyEntry> = {};
  const figures: NonNullable<StoredKey['explanationFigures']> = {};
  const subjects: NonNullable<StoredKey['subjects']> = {};
  const key: StoredKey = { answers, optionCounts: {}, explanations: {}, subjects };
  for (const full of questions) {
    const { topicTag: _topic, subjectName, ...q } = withoutAnswer(full);
    const entry = keyEntry(full);
    if (entry === null) continue;
    paper.push(q);
    answers[q.id] = entry;
    key.optionCounts[q.id] = q.options.length;
    key.explanations[q.id] = full.explanation;
    if (full.explanationFigure) figures[q.id] = full.explanationFigure;
    subjects[q.id] = subjectName ?? null;
  }
  if (Object.keys(figures).length > 0) key.explanationFigures = figures;
  return { paper, key };
}

export async function putPaper(
  env: Bindings,
  examId: string,
  paper: PaperQuestion[],
  key: StoredKey,
) {
  const json = { contentType: 'application/json' };
  await Promise.all([
    env.FILES.put(paperPath(examId), JSON.stringify(paper), { httpMetadata: json }),
    env.FILES.put(keyPath(examId), JSON.stringify(key), { httpMetadata: json }),
  ]);
}

async function readJson<T>(env: Bindings, path: string): Promise<T | null> {
  const object = await env.FILES.get(path);
  return object ? ((await object.json()) as T) : null;
}

export const getPaper = (env: Bindings, examId: string) =>
  readJson<PaperQuestion[]>(env, paperPath(examId));
export const getKey = (env: Bindings, examId: string) => readJson<StoredKey>(env, keyPath(examId));

export async function deletePaper(env: Bindings, examId: string) {
  await env.FILES.delete([paperPath(examId), keyPath(examId)]);
}
