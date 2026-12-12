import { reservePlatformAiSpend, settlePlatformAiSpend } from '@kiwiteach/db';
import { RefParams, routes } from '@kiwiteach/shared';
import { Hono } from 'hono';
import { chatModel, costMicros, estimateTokens, type Turn, type Usage } from '../ai/model';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { parseOptions, readRef } from '../lib/references';
import { asPlatform } from '../lib/tenant';
import { validate } from '../lib/validate';
import { errorFields, log } from '../log';

/**
 * "Draft similar question" (decision 0023): Workers AI writes a new question
 * like a reference question. Nothing is saved here; the operator's editor
 * shows the draft, and only the operator saves it. The cost is booked
 * against the platform-wide monthly AI ceiling, as for the content tools'
 * suggestions.
 */

const OPERATOR = ['operator'] as const;
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const MAX_TOKENS = 700;
const SYSTEM =
  'You write new NEET practice questions that test the same idea as the one given, with different numbers or wording. Keep maths in $...$ LaTeX. Format: similar question. Reply with JSON only: {"question": "<text>", "options": ["<A>", "<B>", "<C>", "<D>"], "answer": "<A-D>", "explanation": "<at most 80 words>"}.';

/**
 * The draft in a model's reply. LaTeX backslashes are often not escaped for
 * JSON (and "\t" in "\text" would turn into a tab), so single backslashes are
 * doubled before parsing.
 */
export function readDraft(reply: string) {
  const start =
    reply.indexOf('{"question"') >= 0 ? reply.indexOf('{"question"') : reply.indexOf('{');
  const end = reply.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  const json = reply
    .slice(start, end + 1)
    .replace(/\\\\|\\(?!["\\])/g, (m) => (m === '\\' ? '\\\\' : m));
  let parsed: { question?: unknown; options?: unknown; answer?: unknown; explanation?: unknown };
  try {
    parsed = JSON.parse(json) as typeof parsed;
  } catch {
    return null;
  }
  const questionText = typeof parsed.question === 'string' ? parsed.question.trim() : '';
  const options = Array.isArray(parsed.options)
    ? parsed.options
        .map((o) => String(o).trim())
        .filter(Boolean)
        .slice(0, 6)
    : [];
  if (!questionText || options.length < 2) return null;
  const letter = String(parsed.answer ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-F]/g, '');
  const index = LETTERS.indexOf(letter.slice(0, 1));
  return {
    questionText: questionText.slice(0, 20_000),
    options: options.map((o) => o.slice(0, 5_000)),
    correctIndex: index >= 0 && index < options.length ? index : null,
    explanation:
      typeof parsed.explanation === 'string' ? parsed.explanation.trim().slice(0, 20_000) : '',
  };
}

export const referenceDraftRoutes = new Hono<AppEnv>().post(
  routes.refDraftSimilar.path,
  validate('param', RefParams),
  async (c) => {
    const { refId } = c.req.valid('param');
    const draft = await asPlatform(c, OPERATOR, async (db) => {
      const ref = await readRef(db, refId);
      const options = parseOptions(ref.options);
      const question = [
        `Subject: ${ref.subject_name ?? 'unknown'}. Chapter: ${ref.chapter_name ?? 'unknown'}.`,
        `Question: ${ref.question_text}`,
        ...options.map((o, i) => `(${LETTERS[i]}) ${o}`),
        ref.correct_index === null ? '' : `Correct answer: (${LETTERS[ref.correct_index]})`,
      ].join('\n');
      const turns: Turn[] = [
        { role: 'system', content: SYSTEM },
        { role: 'user', content: question },
      ];
      const model = chatModel(c.env);
      const estimate = costMicros(model.id, {
        inputTokens: estimateTokens(SYSTEM + question),
        outputTokens: MAX_TOKENS,
      });
      const reservation = await reservePlatformAiSpend(
        db,
        estimate,
        c.var.config.aiPlatformMonthlyLimitMicros,
      );
      if ('refused' in reservation) {
        c.header('Retry-After', '3600');
        throw new ApiError(503, 'ai_platform_limit', 'AI is paused for this month.');
      }
      let reply = '';
      let usage: Usage | null = null;
      try {
        const stream = model.stream(turns, MAX_TOKENS);
        for (let next = await stream.next(); ; next = await stream.next()) {
          if (next.done) {
            usage = next.value;
            break;
          }
          reply += next.value;
        }
      } finally {
        const cost = usage
          ? costMicros(model.id, usage)
          : costMicros(model.id, {
              inputTokens: estimateTokens(SYSTEM + question),
              outputTokens: estimateTokens(reply),
            });
        await settlePlatformAiSpend(db, reservation.month, estimate, cost).catch((err) =>
          log('error', 'ai spend could not be settled', {
            ...errorFields(err),
            requestId: c.var.requestId,
          }),
        );
      }
      const found = readDraft(reply);
      if (!found) throw new ApiError(502, 'ai_unusable', 'No suggestion this time.');
      return found;
    });
    return c.json(routes.refDraftSimilar.response.parse({ draft }));
  },
);
