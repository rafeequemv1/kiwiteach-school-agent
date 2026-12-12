import type { TenantDb } from '@kiwiteach/db';
import {
  KB_PROMPT_DEFAULTS,
  KB_PROMPT_SECTIONS,
  type KbPromptSection,
  KbPrompts,
} from '@kiwiteach/shared';
import { ApiError } from '../errors';

/**
 * Generation prompts (decision 0024): a prompt set's published sections over
 * the built-in ones, and the fixed output rules the API parses. Operators
 * edit the sections; the format below stays in code.
 */

export type Sections = Record<KbPromptSection, string>;

export function parsePrompts(json: string): KbPrompts {
  try {
    return KbPrompts.parse(JSON.parse(json));
  } catch {
    return {};
  }
}

export function withDefaults(prompts: KbPrompts): Sections {
  const out = { ...KB_PROMPT_DEFAULTS };
  for (const key of KB_PROMPT_SECTIONS) {
    const text = prompts[key]?.trim();
    if (text) out[key] = text;
  }
  return out;
}

export interface ResolvedPrompts {
  sections: Sections;
  setId: string | null;
  setName: string | null;
}

/**
 * The sections to generate with: the set's published version (or the
 * built-in text when it has none), or the built-in text with no set.
 * A set of another collection is refused.
 */
export async function resolvePrompts(
  db: TenantDb,
  setId: string | null,
  kbId: string,
): Promise<ResolvedPrompts> {
  if (!setId) return { sections: withDefaults({}), setId: null, setName: null };
  const set = await db.query
    .selectFrom('kb_prompt_sets as s')
    .leftJoin('kb_prompt_versions as v', (j) =>
      j.onRef('v.set_id', '=', 's.id').on('v.status', '=', 'published'),
    )
    .select(['s.id', 's.name', 's.kb_id', 'v.prompts'])
    .where('s.id', '=', setId)
    .executeTakeFirst();
  if (!set || (set.kb_id !== null && set.kb_id !== kbId)) {
    throw new ApiError(404, 'prompt_set_not_found', 'Prompt set not found.');
  }
  return {
    sections: withDefaults(set.prompts ? parsePrompts(set.prompts) : {}),
    setId: set.id,
    setName: set.name,
  };
}

const TYPE_RULES = {
  mcq: 'Type: single-correct multiple choice with four options.',
  assertion:
    'Type: assertion and reason. The question text gives "Assertion (A): ..." and "Reason (R): ..." on separate lines; the four options are the standard ones: "Both A and R are true and R is the correct explanation of A", "Both A and R are true but R is not the correct explanation of A", "A is true but R is false", "A is false but R is true".',
  statements:
    'Type: statement based. The question text lists two to four numbered statements and asks which are correct; the options are combinations such as "I and II only".',
  matching:
    'Type: match the following. The question text gives List I (A to D) and List II (I to IV) as lines; each option is a full matching such as "A-II, B-I, C-IV, D-III".',
} as const;

/** The system prompt for questions: sections, then the fixed type and output rules. */
export function questionSystem(s: Sections, type: keyof typeof TYPE_RULES): string {
  return [
    s.general,
    `Difficulty levels:\n${s.difficulty}`,
    `Options:\n${s.distractors}`,
    `Explanations:\n${s.explanation}`,
    `Notation:\n${s.latex}`,
    TYPE_RULES[type],
    'Format: question set. Reply with JSON only, no other text: {"questions": [{"question": "<text>", "options": ["<A>", "<B>", "<C>", "<D>"], "answer": "<A-D>", "explanation": "<text>", "difficulty": "<Easy|Medium|Hard>", "topic": "<short topic name>"}]}. Escape backslashes in LaTeX as \\\\ inside JSON strings.',
  ].join('\n\n');
}

/** The system prompt for study notes: the notes section, then the fixed output rules. */
export function notesSystem(s: Sections): string {
  return [
    s.notes,
    `Notation:\n${s.latex}`,
    'Use only facts from the chapter text given. Format: study notes. Reply with Markdown only (headings with #, bullet points with -), at most about 1500 words, no preamble.',
  ].join('\n\n');
}
