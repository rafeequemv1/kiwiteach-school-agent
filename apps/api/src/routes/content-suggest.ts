import { reservePlatformAiSpend, settlePlatformAiSpend } from '@kiwiteach/db';
import { answerText } from '@kiwiteach/questions/scoring';
import {
  DIFFICULTIES,
  isWideKind,
  questionKind,
  routes,
  SuggestBody,
  SuggestParams,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import { chatModel, costMicros, estimateTokens, type Turn, type Usage } from '../ai/model';
import { modelFor } from '../ai/model-choice';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { answerIndex, optionTexts } from '../lib/question-store';
import { questionExtras } from '../lib/question-view';
import { asPlatform } from '../lib/tenant';
import { validate } from '../lib/validate';
import { errorFields, log } from '../log';

/**
 * AI suggestions in the operator's question editor (decision 0016), on
 * Workers AI: an explanation, or a difficulty and topic. Nothing is saved
 * here; the editor shows the suggestion and the operator accepts and saves it.
 * The cost is booked against the platform-wide monthly AI ceiling.
 */

const OPERATOR = ['operator'] as const;
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const MAX_TOKENS = { explanation: 500, meta: 80 } as const;

/** The difficulty and topic in a model's reply, if it gave them. */
export function readMeta(reply: string, topics: readonly string[]) {
  const json = /\{[\s\S]*\}/.exec(reply)?.[0];
  let parsed: { difficulty?: unknown; topic?: unknown } = {};
  try {
    parsed = json ? (JSON.parse(json) as typeof parsed) : {};
  } catch {
    parsed = {};
  }
  const difficulty =
    DIFFICULTIES.find((d) => d.toLowerCase() === String(parsed.difficulty ?? '').toLowerCase()) ??
    null;
  const raw = typeof parsed.topic === 'string' ? parsed.topic.trim().slice(0, 200) : '';
  const topic = topics.find((t) => t.toLowerCase() === raw.toLowerCase()) ?? (raw || null);
  return { difficulty, topic };
}

export const contentSuggestRoutes = new Hono<AppEnv>().post(
  routes.suggestForQuestion.path,
  validate('param', SuggestParams),
  validate('json', SuggestBody),
  async (c) => {
    const { questionId } = c.req.valid('param');
    const { kind } = c.req.valid('json');
    const result = await asPlatform(c, OPERATOR, async (db) => {
      const q = await db.query
        .selectFrom('questions as q')
        .leftJoin('chapters as ch', 'ch.id', 'q.chapter_id')
        .select([
          'q.stem',
          'q.options',
          'q.answer',
          'q.question_type',
          'q.meta',
          'q.match_columns',
          'q.chapter_id',
          'ch.name as chapter_name',
          'ch.subject_name',
        ])
        .where('q.id', '=', questionId)
        .executeTakeFirst();
      if (!q) throw new ApiError(404, 'question_not_found', 'Question not found.');
      const topics = q.chapter_id
        ? (
            await db.query
              .selectFrom('chapter_topics as t')
              .select('t.name')
              .where('t.chapter_id', '=', q.chapter_id)
              .orderBy('t.position')
              .limit(60)
              .execute()
          ).map((t) => t.name)
        : [];

      const options = optionTexts(q.options);
      const style = questionKind(q.question_type);
      const answer = answerText({
        correctIndex: isWideKind(style) ? null : answerIndex(q.answer),
        ...questionExtras(q, options.length),
      });
      const question = [
        `Subject: ${q.subject_name ?? 'unknown'}. Chapter: ${q.chapter_name ?? 'unknown'}.`,
        `Question: ${q.stem}`,
        ...options.map((o, i) => `(${LETTERS[i]}) ${o}`),
        answer === null ? '' : `Correct answer: ${answer}`,
      ].join('\n');
      const system =
        kind === 'explanation'
          ? 'You write short, correct explanations for NEET exam questions, for students. Keep maths in $...$ LaTeX. Reply with the explanation only, in at most 120 words.'
          : `You classify NEET exam questions. Reply with JSON only: {"difficulty": "Easy" | "Medium" | "Hard", "topic": "<topic>"}.${
              topics.length > 0
                ? ` Pick the topic from: ${topics.join('; ')}.`
                : ' Name the topic in a few words.'
            }`;
      const turns: Turn[] = [
        { role: 'system', content: system },
        { role: 'user', content: question },
      ];

      const model = chatModel(c.env, false, await modelFor(c, 'assist'));
      const maxTokens = MAX_TOKENS[kind];
      const estimate = costMicros(model.id, {
        inputTokens: estimateTokens(system + question),
        outputTokens: maxTokens,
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
        const stream = model.stream(turns, maxTokens);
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
              inputTokens: estimateTokens(system + question),
              outputTokens: estimateTokens(reply),
            });
        await settlePlatformAiSpend(db, reservation.month, estimate, cost).catch((err) =>
          log('error', 'ai spend could not be settled', {
            ...errorFields(err),
            requestId: c.var.requestId,
          }),
        );
      }
      if (kind === 'explanation') {
        const explanation = reply.trim().slice(0, 20_000);
        if (!explanation) throw new ApiError(502, 'ai_unusable', 'No suggestion this time.');
        return { explanation, difficulty: null, topic: null };
      }
      const meta = readMeta(reply, topics);
      if (!meta.difficulty && !meta.topic) {
        throw new ApiError(502, 'ai_unusable', 'No suggestion this time.');
      }
      return { explanation: null, ...meta };
    });
    return c.json(routes.suggestForQuestion.response.parse(result));
  },
);
