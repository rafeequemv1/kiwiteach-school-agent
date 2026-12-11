import type { BankQuestion, PaperQuestion } from '@kiwiteach/shared';
import type { Bindings } from '../env';

/**
 * Exam papers and answer keys in R2, written once when an exam is published.
 * R2 serves any number of students at once, so starting an exam never loads a
 * whole paper out of D1. The "online-exams/" prefix is not in static.ts's
 * PUBLIC_BUCKETS, so these files are never served publicly.
 */

export interface StoredKey {
  answers: Record<string, number>;
  /** Option counts, to refuse answers that point past the last option. */
  optionCounts: Record<string, number>;
  explanations: Record<string, string | null>;
  /** Subject of each question, for the per-subject breakdown (exams published since 0009). */
  subjects?: Record<string, string | null>;
}

const paperPath = (examId: string) => `online-exams/${examId}/paper.json`;
const keyPath = (examId: string) => `online-exams/${examId}/key.json`;

/** Splits questions into the paper students see and the key only the server reads. */
export function splitPaper(questions: readonly (BankQuestion & { subjectName?: string | null })[]) {
  const paper: PaperQuestion[] = [];
  const key: StoredKey = { answers: {}, optionCounts: {}, explanations: {}, subjects: {} };
  for (const { correctIndex, explanation, topicTag: _topic, subjectName, ...q } of questions) {
    paper.push(q);
    key.answers[q.id] = correctIndex as number;
    key.optionCounts[q.id] = q.options.length;
    key.explanations[q.id] = explanation;
    if (key.subjects) key.subjects[q.id] = subjectName ?? null;
  }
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
