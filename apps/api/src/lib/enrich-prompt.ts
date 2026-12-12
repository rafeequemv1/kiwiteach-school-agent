import { DIFFICULTIES, type EnrichField, type EnrichFill } from '@kiwiteach/shared';
import { optionList } from './embeddings';

/**
 * Bulk enrichment's prompt and the reading of the model's reply (pure, so it
 * is unit tested). The model fills the AI fields; time to solve is estimated
 * from the question itself, as the old app did.
 */

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

/** Fields the model fills; "time" is worked out without it. */
export const AI_FIELDS: readonly EnrichField[] = [
  'difficulty',
  'topic',
  'answer',
  'explanation',
  'rating',
];

export interface EnrichQuestion {
  id: string;
  question_text: string;
  options: string | null;
  correct_index: number | null;
  question_type: string | null;
  difficulty: string | null;
  chapter_id: string | null;
  chapter_label: string | null;
  subject_label: string | null;
  figure_url: string | null;
}

const ASK: Record<string, string> = {
  difficulty: '"difficulty": "Easy" | "Medium" | "Hard"',
  topic: '"topic": the topic (from the chapter\'s list when it has one)',
  answer: '"answer": the letter of the correct option',
  explanation:
    '"explanation": a correct explanation for students, at most 80 words, maths in $...$',
  rating:
    '"rating": 1-5 for a NEET repeater (5 elite exam-like, 4 strong, 3 standard, 2 weak, 1 poor)',
};

export function enrichPrompt(
  questions: readonly EnrichQuestion[],
  fields: readonly EnrichField[],
  topicsByChapter: ReadonlyMap<string, readonly string[]>,
): { system: string; user: string } {
  const asked = fields.filter((f) => AI_FIELDS.includes(f));
  const system = [
    'You complete missing details of NEET exam questions. For each numbered question reply with',
    'one JSON object; reply with a JSON array only, no prose:',
    `[{"n": <question number>, ${asked.map((f) => ASK[f]).join(', ')}}]`,
    'Leave a key out when you are not sure. Never change the question.',
  ].join('\n');
  const chapters = [...new Set(questions.map((q) => q.chapter_id ?? ''))];
  const topicLines = chapters.flatMap((id) => {
    const topics = topicsByChapter.get(id) ?? [];
    const name = questions.find((q) => q.chapter_id === id)?.chapter_label ?? 'unknown';
    return topics.length > 0 ? [`Topics of chapter "${name}": ${topics.join('; ')}`] : [];
  });
  const items = questions.map((q, i) => {
    const options = optionList(q.options);
    return [
      `Question ${i + 1} (${q.subject_label ?? 'subject unknown'}, chapter ${q.chapter_label ?? 'unknown'}):`,
      q.question_text,
      ...options.map((o, j) => `(${LETTERS[j] ?? j + 1}) ${o}`),
      q.correct_index === null ? '' : `Correct answer: (${LETTERS[q.correct_index] ?? '?'})`,
    ]
      .filter(Boolean)
      .join('\n');
  });
  return { system, user: [...topicLines, ...items].join('\n\n') };
}

function arrayIn(reply: string): unknown[] {
  const text = /\[[\s\S]*\]/.exec(reply)?.[0];
  if (!text) return [];
  try {
    const parsed: unknown = JSON.parse(text);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** What the reply fills for each question (by index), keeping only valid values. */
export function readFills(
  reply: string,
  questions: readonly EnrichQuestion[],
  fields: readonly EnrichField[],
  topicsByChapter: ReadonlyMap<string, readonly string[]>,
): EnrichFill[] {
  const fills: EnrichFill[] = questions.map(() => ({}));
  arrayIn(reply).forEach((item, i) => {
    if (!item || typeof item !== 'object') return;
    const o = item as Record<string, unknown>;
    const n = Number(o.n ?? i + 1);
    const q = questions[n - 1];
    const fill = fills[n - 1];
    if (!q || !fill) return;
    if (fields.includes('difficulty')) {
      const d = DIFFICULTIES.find(
        (x) => x.toLowerCase() === String(o.difficulty ?? '').toLowerCase(),
      );
      if (d) fill.difficulty = d;
    }
    if (fields.includes('topic') && typeof o.topic === 'string' && o.topic.trim()) {
      const raw = o.topic.trim().slice(0, 200);
      const topics = topicsByChapter.get(q.chapter_id ?? '') ?? [];
      fill.topic = topics.find((t) => t.toLowerCase() === raw.toLowerCase()) ?? raw;
    }
    if (fields.includes('answer')) {
      const count = optionList(q.options).length;
      const raw = String(o.answer ?? '')
        .trim()
        .replace(/[()]/g, '')
        .toUpperCase();
      const index = /^[A-F]$/.test(raw)
        ? LETTERS.indexOf(raw)
        : /^\d$/.test(raw)
          ? Number(raw) - 1
          : -1;
      if (index >= 0 && index < count) fill.answer = index;
    }
    if (
      fields.includes('explanation') &&
      typeof o.explanation === 'string' &&
      o.explanation.trim()
    ) {
      fill.explanation = o.explanation.trim().slice(0, 20_000);
    }
    if (fields.includes('rating')) {
      const r = Number(o.rating);
      if (Number.isInteger(r) && r >= 1 && r <= 5) fill.rating = r;
    }
  });
  return fills;
}

/** Seconds a student needs, from the question's length, style and difficulty (the old app's rule). */
export function estimateSeconds(q: EnrichQuestion, difficulty?: string | null): number {
  const words = q.question_text.trim() ? q.question_text.trim().split(/\s+/).length : 0;
  const type = (q.question_type ?? 'mcq').toLowerCase();
  const diff = (difficulty ?? q.difficulty ?? 'Medium').toLowerCase();
  let base = /match|statement/.test(type)
    ? 75
    : /reason|assertion/.test(type)
      ? 90
      : type === 'descriptive'
        ? 180
        : 45;
  if (diff.includes('hard')) base += 25;
  else if (diff.includes('easy')) base -= 10;
  base += Math.min(90, Math.max(0, Math.round((words - 25) * 2.5)));
  if (q.figure_url) base += 20;
  return Math.min(3600, Math.max(5, Math.round(base)));
}
