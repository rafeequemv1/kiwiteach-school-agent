import * as z from 'zod';
import type { RouteSpec } from './contract';

/**
 * Generation prompt sets (decision 0024), like the old kb_prompt_sets: named
 * sets of editable sections, versioned (draft, published, archived) like the
 * chat prompts. AI question generation and AI study notes use the published
 * version of the chosen set; a section left empty uses the built-in text.
 * The output format is fixed in the API and cannot be edited.
 */

const Ok = z.object({ ok: z.literal(true) });
const Id = z.string().min(1).max(64);

export const KB_PROMPT_SECTIONS = [
  'general',
  'difficulty',
  'distractors',
  'explanation',
  'latex',
  'notes',
] as const;
export type KbPromptSection = (typeof KB_PROMPT_SECTIONS)[number];
export const KB_PROMPT_MAX_CHARS = 4000;

/** The built-in text of each section (shortened from the old app's NEET prompts). */
export const KB_PROMPT_DEFAULTS: Record<KbPromptSection, string> = {
  general:
    'You write exam questions in the style of a real recent NEET (UG) paper: precise, unambiguous, testing understanding of the chapter, never trivia or textbook recitation. Use only facts that are in the chapter text given. Every question has exactly one correct option.',
  difficulty:
    'Easy: one direct idea from the chapter, answerable in under a minute. Medium: two linked ideas or a short calculation. Hard: several steps, a tricky application or a close comparison; still fair and solvable from the chapter.',
  distractors:
    'Wrong options must be plausible: common misconceptions, sign or unit slips, a neighbouring concept. Keep all options similar in length and form. Never use "all of the above" or "none of the above".',
  explanation:
    'Explain in at most 80 words why the correct option is right and, briefly, why the most tempting wrong one is wrong.',
  latex:
    'Write maths, chemical formulae and units in LaTeX inside $...$, for example $v = u + at$, $\\mathrm{H_2SO_4}$, $9.8\\,\\mathrm{m\\,s^{-2}}$.',
  notes:
    'Write clear revision notes for students preparing for the exam: key definitions, laws and formulae, important diagrams described in words, typical exam traps, and a short summary. Use headings and bullet points.',
};

export const KbPrompts = z.partialRecord(
  z.enum(KB_PROMPT_SECTIONS),
  z.string().trim().max(KB_PROMPT_MAX_CHARS),
);
export type KbPrompts = z.infer<typeof KbPrompts>;

const VersionInfo = z.object({ version: z.number(), prompts: KbPrompts, at: z.number() });

export const KbPromptSet = z.object({
  id: z.string(),
  kbId: z.string().nullable(),
  name: z.string(),
  published: VersionInfo.nullable(),
  draft: VersionInfo.nullable(),
});
export type KbPromptSet = z.infer<typeof KbPromptSet>;
export const KbPromptSetsQuery = z.object({ kbId: Id.optional() });
export const KbPromptSetsResponse = z.object({
  sets: z.array(KbPromptSet),
  defaults: z.record(z.string(), z.string()),
  maxChars: z.number(),
});
export const NewKbPromptSetBody = z.strictObject({
  name: z.string().trim().min(1).max(100),
  kbId: Id.nullable().default(null),
});
export const RenameKbPromptSetBody = z.strictObject({ name: z.string().trim().min(1).max(100) });
export const KbPromptSetParams = z.object({ setId: Id });
export const KbPromptDraftBody = z.strictObject({ prompts: KbPrompts });
export const KbPromptRevertBody = z.strictObject({ version: z.number().int().min(1) });
export const KbPromptVersionResponse = z.object({ version: z.number() });
export const KbPromptSetResponse = z.object({ set: KbPromptSet });
export const KbPromptHistoryResponse = z.object({
  versions: z.array(
    z.object({
      version: z.number(),
      status: z.enum(['draft', 'published', 'archived']),
      prompts: KbPrompts,
      createdAt: z.number(),
      publishedAt: z.number().nullable(),
    }),
  ),
});

const BASE = '/api/admin/knowledge/prompt-sets';

export const kbPromptRoutes = {
  kbPromptSets: {
    method: 'GET',
    path: BASE,
    query: KbPromptSetsQuery,
    response: KbPromptSetsResponse,
  },
  kbPromptSetCreate: {
    method: 'POST',
    path: BASE,
    body: NewKbPromptSetBody,
    response: KbPromptSetResponse,
  },
  kbPromptSetRename: {
    method: 'PATCH',
    path: `${BASE}/:setId`,
    body: RenameKbPromptSetBody,
    response: Ok,
  },
  kbPromptSetDelete: { method: 'DELETE', path: `${BASE}/:setId`, response: Ok },
  kbPromptSaveDraft: {
    method: 'PATCH',
    path: `${BASE}/:setId/draft`,
    body: KbPromptDraftBody,
    response: KbPromptVersionResponse,
  },
  kbPromptDiscardDraft: { method: 'DELETE', path: `${BASE}/:setId/draft`, response: Ok },
  kbPromptPublish: {
    method: 'POST',
    path: `${BASE}/:setId/publish`,
    response: KbPromptVersionResponse,
  },
  kbPromptHistory: {
    method: 'GET',
    path: `${BASE}/:setId/history`,
    response: KbPromptHistoryResponse,
  },
  kbPromptRevert: {
    method: 'POST',
    path: `${BASE}/:setId/revert`,
    body: KbPromptRevertBody,
    response: Ok,
  },
} as const satisfies Record<string, RouteSpec>;
