import {
  QUALITY_CATEGORIES,
  QUALITY_SEVERITIES,
  type QualityCategorySchema,
  type QualitySeveritySchema,
} from '@kiwiteach/shared';
import type * as z from 'zod';
import { optionList, textHash } from './embeddings';

/**
 * The AI quality check's prompt and the reading of its reply. Each request
 * reviews a few questions of one chapter; the model answers with JSON only.
 */

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export interface ReviewQuestion {
  id: string;
  question_text: string;
  options: string | null;
  correct_index: number | null;
  explanation: string | null;
  question_type: string | null;
}

export interface Issue {
  n: number;
  category: z.infer<typeof QualityCategorySchema>;
  severity: z.infer<typeof QualitySeveritySchema>;
  note: string;
}

/** What the reviewer sees of a question; its hash says when it changed since the last check. */
export function reviewText(q: ReviewQuestion): string {
  const options = optionList(q.options);
  return [
    q.question_text,
    ...options.map((o, i) => `(${LETTERS[i] ?? i + 1}) ${o}`),
    q.correct_index === null
      ? 'Marked answer: none'
      : `Marked answer: (${LETTERS[q.correct_index] ?? q.correct_index + 1})`,
    q.explanation ? `Explanation: ${q.explanation}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export const reviewHash = (q: ReviewQuestion) => textHash(reviewText(q));

export function qualityPrompt(
  chapter: { name: string; subjectName: string | null; topics: readonly string[] },
  questions: readonly ReviewQuestion[],
): { system: string; user: string } {
  const system = [
    'You are a strict reviewer of NEET exam questions. For each numbered question, check:',
    '- answer: the marked answer is wrong, missing, or the explanation contradicts it;',
    '- ambiguity: more than one option is defensible, or the stem is unclear;',
    '- formatting: broken LaTeX, garbled text, missing options or figures referred to but absent;',
    '- syllabus: the question is outside the chapter or the NEET syllabus;',
    '- other: anything else a teacher must fix.',
    'Only report real problems. Reply with JSON only, no prose:',
    '[{"n": 1, "issues": [{"category": "answer", "severity": "high", "note": "<one sentence>"}]}]',
    'Use severity "high" for a wrong answer, "medium" for ambiguity or syllabus, "low" for formatting.',
    'Give every question, with "issues": [] when it is fine.',
  ].join('\n');
  const user = [
    `Subject: ${chapter.subjectName ?? 'unknown'}. Chapter: ${chapter.name}.`,
    chapter.topics.length > 0 ? `Chapter topics: ${chapter.topics.join('; ')}.` : '',
    '',
    ...questions.map((q, i) => `Question ${i + 1}:\n${reviewText(q).slice(0, 3000)}\n`),
  ].join('\n');
  return { system, user };
}

const pick = <T extends string>(allowed: readonly T[], raw: unknown, fallback: T): T =>
  allowed.find(
    (a) =>
      a ===
      String(raw ?? '')
        .toLowerCase()
        .trim(),
  ) ?? fallback;

/** The issues in a model's reply, for questions 1..count; anything unreadable is dropped. */
export function readIssues(reply: string, count: number): Issue[] {
  const json = /\[[\s\S]*\]/.exec(reply)?.[0];
  let parsed: unknown;
  try {
    parsed = json ? JSON.parse(json) : [];
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const issues: Issue[] = [];
  for (const entry of parsed) {
    const e = (entry ?? {}) as { n?: unknown; issues?: unknown };
    const n = Number(e.n);
    if (!Number.isInteger(n) || n < 1 || n > count || !Array.isArray(e.issues)) continue;
    for (const raw of e.issues.slice(0, 5)) {
      const i = (raw ?? {}) as { category?: unknown; severity?: unknown; note?: unknown };
      const note = typeof i.note === 'string' ? i.note.trim().slice(0, 1000) : '';
      if (!note) continue;
      issues.push({
        n,
        category: pick(QUALITY_CATEGORIES, i.category, 'other'),
        severity: pick(QUALITY_SEVERITIES, i.severity, 'medium'),
        note,
      });
    }
  }
  return issues;
}
