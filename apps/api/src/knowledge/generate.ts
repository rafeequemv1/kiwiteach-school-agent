import { reservePlatformAiSpend, settlePlatformAiSpend, type TenantDb } from '@kiwiteach/db';
import type { Context } from 'hono';
import { chatModel, costMicros, estimateTokens, type Turn, type Usage } from '../ai/model';
import { modelFor } from '../ai/model-choice';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { errorFields, log } from '../log';

/**
 * One Workers AI request for the knowledge tools (decision 0024), booked
 * against the platform-wide monthly AI ceiling like the operators' other AI
 * tools: reserve the estimate, run, settle the real cost.
 */
export async function runModel(
  c: Context<AppEnv>,
  db: TenantDb,
  system: string,
  user: string,
  maxTokens: number,
): Promise<{ reply: string; model: string }> {
  const model = chatModel(c.env, false, await modelFor(c, 'assist'));
  const turns: Turn[] = [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ];
  const input = estimateTokens(system + user);
  const estimate = costMicros(model.id, { inputTokens: input, outputTokens: maxTokens });
  const reservation = await reservePlatformAiSpend(
    db,
    estimate,
    c.var.config.aiPlatformMonthlyLimitMicros,
  );
  if ('refused' in reservation) {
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
  return { reply, model: model.id };
}

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const DIFFICULTY = ['Easy', 'Medium', 'Hard'] as const;
export type Difficulty = (typeof DIFFICULTY)[number];

export interface ParsedQuestion {
  questionText: string;
  options: string[];
  correctIndex: number | null;
  explanation: string;
  difficulty: Difficulty | null;
  topic: string;
}

/**
 * The questions in a model's reply. LaTeX backslashes are often not escaped
 * for JSON, so single backslashes are doubled before parsing; a "\n" left
 * as text (not a LaTeX command) becomes a line break.
 */
export function readQuestions(reply: string): ParsedQuestion[] {
  const marker = reply.indexOf('{"questions"');
  const start = marker >= 0 ? marker : reply.search(/[[{]/);
  const end = Math.max(reply.lastIndexOf('}'), reply.lastIndexOf(']'));
  if (start < 0 || end <= start) return [];
  const json = reply
    .slice(start, end + 1)
    .replace(/\\\\|\\(?!["\\])/g, (m) => (m === '\\' ? '\\\\' : m));
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return [];
  }
  const list = Array.isArray(parsed)
    ? parsed
    : (parsed as { questions?: unknown } | null)?.questions;
  if (!Array.isArray(list)) return [];
  return list.flatMap((item) => {
    const q = (item ?? {}) as Record<string, unknown>;
    const text = (v: unknown) =>
      typeof v === 'string' ? v.replace(/\\n(?![a-z])/g, '\n').trim() : '';
    const questionText = text(q.question).slice(0, 20_000);
    const options = Array.isArray(q.options)
      ? q.options
          .map((o) => text(String(o)).slice(0, 5_000))
          .filter(Boolean)
          .slice(0, 6)
      : [];
    if (!questionText || options.length < 2) return [];
    const letter = String(q.answer ?? '')
      .trim()
      .toUpperCase()
      .replace(/^\(?([A-F])\)?.*$/, '$1');
    const index = LETTERS.indexOf(letter);
    const difficulty = DIFFICULTY.find(
      (d) => d.toLowerCase() === String(q.difficulty ?? '').toLowerCase(),
    );
    return [
      {
        questionText,
        options,
        correctIndex: index >= 0 && index < options.length ? index : null,
        explanation: text(q.explanation).slice(0, 20_000),
        difficulty: difficulty ?? null,
        topic: text(q.topic).slice(0, 200),
      },
    ];
  });
}

/** The notes in a model's reply: Markdown, without a code fence around it. */
export function readNotes(reply: string): string {
  const fenced = /```(?:markdown|md)?\n([\s\S]*?)```/.exec(reply);
  const body = (fenced?.[1] ?? reply).trim();
  return body.slice(0, 20_000);
}
