import { reservePlatformAiSpend, settlePlatformAiSpend, type TenantDb } from '@kiwiteach/db';
import {
  BLOG_WRITE_MAX_BYTES,
  BlogAiArticleBody,
  BlogAiDraftBody,
  routes,
} from '@kiwiteach/shared';
import { type Context, Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { chatModel, costMicros, estimateTokens, type Turn, type Usage } from '../ai/model';
import { modelFor } from '../ai/model-choice';
import type { AppEnv } from '../env';
import { ApiError, errorResponse } from '../errors';
import { asPlatform } from '../lib/tenant';
import { validate } from '../lib/validate';
import { errorFields, log } from '../log';

/**
 * AI helpers in the operator's blog editor (decision 0022), on Workers AI:
 * a Markdown draft from a topic, SEO title and description, and FAQs. Nothing
 * is saved here; the editor puts the suggestion in the form. Each call is
 * booked against the platform-wide monthly AI ceiling, like the question
 * editor's suggestions (content-suggest.ts).
 */

const OPERATOR = ['operator'] as const;
const ARTICLE_CHARS = 12_000;

// Article bodies may be long: exempt from the 64 KB API limit (app.ts), limited here.
const writeLimit = bodyLimit({
  maxSize: BLOG_WRITE_MAX_BYTES,
  onError: (c) => errorResponse(c, new ApiError(413, 'payload_too_large', 'Request too large.')),
});

const unusable = () => new ApiError(502, 'ai_unusable', 'No suggestion this time.');

/** One model call, its cost reserved first and settled after. */
async function assist(
  c: Context<AppEnv>,
  db: TenantDb,
  system: string,
  prompt: string,
  maxTokens: number,
): Promise<string> {
  const turns: Turn[] = [
    { role: 'system', content: system },
    { role: 'user', content: prompt },
  ];
  const model = chatModel(c.env, false, await modelFor(c, 'assist'));
  const input = estimateTokens(system + prompt);
  const estimate = costMicros(model.id, { inputTokens: input, outputTokens: maxTokens });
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
    const stream = model.stream(turns, maxTokens);
    for (let next = await stream.next(); ; next = await stream.next()) {
      if (next.done) {
        usage = next.value;
        break;
      }
      reply += next.value;
    }
  } finally {
    const cost = costMicros(
      model.id,
      usage ?? { inputTokens: input, outputTokens: estimateTokens(reply) },
    );
    await settlePlatformAiSpend(db, reservation.month, estimate, cost).catch((err) =>
      log('error', 'ai spend could not be settled', {
        ...errorFields(err),
        requestId: c.var.requestId,
      }),
    );
  }
  return reply.trim();
}

/** The first JSON object or array in a reply, or undefined. */
export function jsonIn(reply: string, kind: 'object' | 'array'): unknown {
  const text = reply.replace(/```(?:json)?/gi, '');
  const match = kind === 'object' ? /\{[\s\S]*\}/.exec(text) : /\[[\s\S]*\]/.exec(text);
  if (!match) return undefined;
  try {
    return JSON.parse(match[0]);
  } catch {
    return undefined;
  }
}

/** A draft's title (its first `# ` heading) and the Markdown after it. */
export function splitDraft(reply: string, topic: string): { title: string; body: string } {
  const text = reply
    .replace(/^```(?:markdown|md)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
  const heading = /^#\s+(.+)$/m.exec(text);
  if (!heading?.[1]) return { title: topic.slice(0, 200), body: text };
  const body = (
    text.slice(0, heading.index) + text.slice(heading.index + heading[0].length)
  ).trim();
  return { title: heading[1].trim().slice(0, 200), body };
}

const plain = (value: unknown, max: number) =>
  typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';

/** Up to 8 question and answer pairs from a reply. */
export function readFaqs(reply: string): { question: string; answer: string }[] {
  const parsed = jsonIn(reply, 'array');
  if (!Array.isArray(parsed)) return [];
  const faqs: { question: string; answer: string }[] = [];
  for (const item of parsed) {
    if (!item || typeof item !== 'object') continue;
    const question = plain((item as { question?: unknown }).question, 300);
    const answer = plain((item as { answer?: unknown }).answer, 2000);
    if (question && answer) faqs.push({ question, answer });
    if (faqs.length === 8) break;
  }
  return faqs;
}

const article = (b: { title: string; excerpt: string; body: string }) =>
  `Title: ${b.title}\nExcerpt: ${b.excerpt || '(none)'}\n\nArticle (Markdown):\n${b.body.slice(0, ARTICLE_CHARS)}`;

export const blogAiRoutes = new Hono<AppEnv>()
  .post(routes.blogAiDraft.path, writeLimit, validate('json', BlogAiDraftBody), async (c) => {
    const { topic, notes } = c.req.valid('json');
    const reply = await asPlatform(c, OPERATOR, (db) =>
      assist(
        c,
        db,
        'You write educational blog articles for KiwiTeach, a platform for NEET and school teachers in India. Write in clear, professional English for teachers, students and parents. Reply in Markdown only: start with a "# " title line, then 4 to 8 sections with "## " headings, short paragraphs and lists. No HTML. Do not invent statistics, dates or quotes.',
        `Topic: ${topic}${notes ? `\nNotes from the editor: ${notes}` : ''}`,
        1800,
      ),
    );
    const draft = splitDraft(reply, topic);
    if (!draft.body) throw unusable();
    return c.json(routes.blogAiDraft.response.parse(draft));
  })

  .post(routes.blogAiSeo.path, writeLimit, validate('json', BlogAiArticleBody), async (c) => {
    const body = c.req.valid('json');
    const reply = await asPlatform(c, OPERATOR, (db) =>
      assist(
        c,
        db,
        'You write SEO metadata for blog articles. Reply with JSON only: {"seoTitle": "<at most 60 characters>", "seoDescription": "<at most 155 characters, states the benefit to the reader>"}.',
        article(body),
        200,
      ),
    );
    const parsed = jsonIn(reply, 'object') as { seoTitle?: unknown; seoDescription?: unknown };
    const seoTitle = plain(parsed?.seoTitle, 200);
    const seoDescription = plain(parsed?.seoDescription, 320);
    if (!seoTitle && !seoDescription) throw unusable();
    return c.json(routes.blogAiSeo.response.parse({ seoTitle, seoDescription }));
  })

  .post(routes.blogAiFaqs.path, writeLimit, validate('json', BlogAiArticleBody), async (c) => {
    const body = c.req.valid('json');
    const reply = await asPlatform(c, OPERATOR, (db) =>
      assist(
        c,
        db,
        'You write FAQs for blog articles, for search snippets. Reply with JSON only: an array of 5 to 8 objects {"question": "...", "answer": "..."}. Questions are what readers would ask; answers are 1 to 4 plain sentences taken from the article, with no HTML or Markdown.',
        article(body),
        1000,
      ),
    );
    const faqs = readFaqs(reply);
    if (faqs.length === 0) throw unusable();
    return c.json(routes.blogAiFaqs.response.parse({ faqs }));
  });
