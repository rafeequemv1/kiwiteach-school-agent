import { type DraftedQuestion, type ForgeKind, stemHash } from '@kiwiteach/shared';
import * as z from 'zod';

/**
 * Reading the model's reply for chapter questions, strictly: the reply must
 * be one JSON object {"questions": [...]}, and each question must have a
 * stem, exactly four different options, an answer letter A to D, an
 * explanation and a difficulty. A question that breaks any rule is dropped,
 * not repaired. LaTeX backslashes the model forgot to escape for JSON are
 * doubled first, as for the knowledge tools.
 */

const LETTERS = ['A', 'B', 'C', 'D'] as const;
const trimmed = (max: number, min = 1) => z.string().trim().min(min).max(max);
const caseless = <T extends readonly [string, ...string[]]>(values: T) =>
  z.preprocess(
    (v) =>
      typeof v === 'string'
        ? values.find((x) => x.toLowerCase() === v.trim().toLowerCase().replace(/[()]/g, ''))
        : v,
    z.enum(values),
  );

export const ModelQuestion = z.object({
  question: trimmed(4000, 8),
  options: z.array(trimmed(1000)).length(4),
  answer: caseless(LETTERS),
  explanation: trimmed(2000),
  difficulty: caseless(['Easy', 'Medium', 'Hard'] as const),
  topic: z.string().trim().max(200).optional(),
  style: z.string().trim().max(40).optional(),
  passage: z.string().trim().max(600).optional(),
});
export type ModelQuestion = z.infer<typeof ModelQuestion>;

const Reply = z.object({ questions: z.array(z.unknown()).max(40) });

/** The JSON object in a reply (a ```json fence or prose around it is allowed), or null. */
function jsonObject(reply: string): unknown {
  const start = reply.indexOf('{');
  const end = reply.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  const text = reply
    .slice(start, end + 1)
    // Keep real JSON escapes; any other backslash is LaTeX and is doubled. "\t", "\f", "\b",
    // "\r" and "\n" before a letter are LaTeX too (\theta, \frac, \beta, \rho, \nabla).
    .replace(/\\(u[0-9a-fA-F]{4}|[\\"/]|[bfnrt](?![a-z])|)/g, (m, keep: string) =>
      keep ? m : '\\\\',
    );
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** Lower case letters and digits only, for comparing a quote with the chapter. */
const fold = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/**
 * The quoted passage if the chapter really has it (the start of the quote,
 * folded, appears in the folded chapter text), else null: a quote the model
 * made up is not shown as grounding.
 */
export function groundedPassage(passage: string | undefined, chapterText: string): string | null {
  if (!passage) return null;
  const quote = fold(passage);
  if (quote.length < 12) return null;
  const probe = quote.slice(0, 80);
  return fold(chapterText).includes(probe) ? passage.slice(0, 400) : null;
}

export interface ParsedForge {
  questions: (DraftedQuestion & { hash: string })[];
  /** Items in the reply that broke a rule. */
  rejected: number;
  /** The reply was not one JSON object with a questions list. */
  unreadable: boolean;
}

/** The valid, distinct questions in a reply, at most `max`, with their stem hashes. */
export function parseForgeReply(
  reply: string,
  max: number,
  chapter: { id: string; text: string },
  kinds: readonly ForgeKind[],
): ParsedForge {
  const top = Reply.safeParse(jsonObject(reply));
  if (!top.success) return { questions: [], rejected: 0, unreadable: true };
  const out: ParsedForge['questions'] = [];
  const seen = new Set<string>();
  let rejected = 0;
  for (const item of top.data.questions) {
    const q = ModelQuestion.safeParse(item);
    if (!q.success) {
      rejected++;
      continue;
    }
    const options = q.data.options.map((o) => o.replace(/^\(?[A-Da-d][).:]\s+/, ''));
    const distinct = new Set(options.map(fold));
    const hash = stemHash(q.data.question);
    if (distinct.size !== 4 || [...distinct].some((o) => !o) || seen.has(hash)) {
      rejected++;
      continue;
    }
    seen.add(hash);
    const style = kinds.find((k) => k === q.data.style) ?? null;
    out.push({
      text: q.data.question,
      options,
      correctIndex: LETTERS.indexOf(q.data.answer),
      difficulty: q.data.difficulty,
      explanation: q.data.explanation,
      chapterId: chapter.id,
      topic: (q.data.topic || style || '').slice(0, 200) || null,
      passage: groundedPassage(q.data.passage, chapter.text),
      hash,
    });
    if (out.length === max) break;
  }
  return { questions: out, rejected, unreadable: false };
}
