import { demoModel } from '../demo/model';
import type { Bindings } from '../env';
import { log } from '../log';
import { claudeModel } from './claude';
import { fakeModel } from './fake-model';
import { apiOf, BACKUP_MODEL, DEFAULT_MODEL, isClaude, MODELS, type Usage } from './models';
import { textStep } from './step-stream';
import {
  parseStep,
  type StepResult,
  stepBody,
  type ToolCall,
  type ToolSpec,
  toWorkersMessages,
} from './tool-calls';

export { apiOf, costMicros, DEFAULT_MODEL, estimateTokens, MODELS, type Usage } from './models';
export type { ModelApi, StepResult, ToolCall, ToolSpec } from './tool-calls';

/**
 * The chat model behind an interface, so the route does not care whether it
 * is Workers AI, Claude or the fake used in tests and the smoke test.
 */

export interface Turn {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  /** For a tool result: the id of the call it answers. */
  toolCallId?: string;
  /** For an assistant turn that called tools: the calls. */
  toolCalls?: ToolCall[];
  /** For the same turn: the model's own blocks (StepResult.raw), sent back unchanged. */
  raw?: unknown;
}

export interface ChatModel {
  readonly id: string;
  /** Yields text as it arrives; returns token counts if the model reports them. */
  stream(turns: Turn[], maxTokens: number): AsyncGenerator<string, Usage | null>;
  /**
   * One step of the agent loop, not streamed: either text or tool calls. With
   * no tools it is a plain answer (also used for the thread summary).
   */
  step(turns: Turn[], tools: ToolSpec[], maxTokens: number): Promise<StepResult>;
  /**
   * The same step, streamed: yields the reply's text as it arrives and
   * returns the parsed step (step-stream.ts decides what may be shown).
   */
  streamStep?(
    turns: Turn[],
    tools: ToolSpec[],
    maxTokens: number,
  ): AsyncGenerator<string, StepResult>;
}

/**
 * The model for the School Agent's tool loop, unless AI_AGENT_MODEL
 * names another or an operator picks one in Admin > AI models (decision 0025).
 */
export const DEFAULT_AGENT_MODEL = DEFAULT_MODEL;

export const PRICES: Readonly<Record<string, { input: number; output: number }>> =
  Object.fromEntries(
    Object.entries(MODELS).map(([id, m]) => [id, { input: m.input, output: m.output }]),
  );

/** Priced models that call tools: operators choose the agent's among these (decision 0021). */
export const TOOL_MODELS: ReadonlySet<string> = new Set(
  Object.entries(MODELS)
    .filter(([, m]) => m.tools)
    .map(([id]) => id),
);

/** Priced models that stream plain answers: the chat's choices. */
export const STREAM_MODELS: ReadonlySet<string> = new Set(
  Object.entries(MODELS)
    .filter(([id, m]) => m.api !== 'responses' && id !== 'demo')
    .map(([id]) => id),
);

/**
 * The model behind a job until an operator picks one: for the agent
 * AI_AGENT_MODEL, else its default; for the rest AI_CHAT_MODEL, else the default.
 */
export const fallbackModel = (env: Bindings, slot: 'chat' | 'agent' | 'assist' = 'chat') =>
  slot === 'agent' ? env.AI_AGENT_MODEL || DEFAULT_AGENT_MODEL : env.AI_CHAT_MODEL || DEFAULT_MODEL;

/** `id` is the model chosen in Admin (see model-choice.ts); without it, the fallback. */
export function chatModel(env: Bindings, demo = false, id?: string): ChatModel {
  if (demo) return demoModel;
  if (env.AI_FAKE === '1' && env.APP_ENV !== 'production') return fakeModel;
  const chosen = id || fallbackModel(env);
  // Claude without its key (the secret was removed) runs as the default model.
  if (isClaude(chosen)) {
    return env.ANTHROPIC_API_KEY
      ? claudeModel(chosen, env.ANTHROPIC_API_KEY)
      : workersAi(env.AI, DEFAULT_MODEL);
  }
  return workersAi(env.AI, chosen);
}

type RunAi = { run(model: string, input: unknown): Promise<unknown> };

/** Cloudflare's answer for a model it does not serve (any more). */
const NO_SUCH_MODEL = /no such model|model not found|deprecated|\b50(07|28)\b/i;

/** Runs a model; one that was retired is answered by the backup model instead. */
async function runAi(ai: Ai, id: string, input: unknown): Promise<unknown> {
  const run = ai as unknown as RunAi;
  try {
    return await run.run(id, input);
  } catch (err) {
    const gone = NO_SUCH_MODEL.test(err instanceof Error ? err.message : String(err));
    if (!gone || id === BACKUP_MODEL || apiOf(id) !== 'chat') throw err;
    log('error', 'ai model retired: using the backup model', { model: id, backup: BACKUP_MODEL });
    return run.run(BACKUP_MODEL, input);
  }
}

function workersAi(ai: Ai, id: string): ChatModel {
  const model: ChatModel = {
    id,
    async step(turns, tools, maxTokens) {
      const body = await runAi(ai, id, stepBody(apiOf(id), turns, tools, maxTokens));
      return parseStep(body, tools);
    },
    async *streamStep(turns, tools, maxTokens) {
      // Responses-style models (gpt-oss) stream in another shape: take them whole.
      if (apiOf(id) !== 'chat') {
        const whole = await model.step(turns, tools, maxTokens);
        if (whole.text) yield whole.text;
        return whole;
      }
      const body = await runAi(ai, id, {
        ...stepBody('chat', turns, tools, maxTokens),
        stream: true,
      });
      // Some models answer in one piece even when asked to stream.
      if (!(body instanceof ReadableStream)) {
        const step = parseStep(body, tools);
        if (step.text) yield step.text;
        return step;
      }
      const extra: StreamedExtra = { toolCalls: [] };
      const step = yield* textStep(streamedPieces(body, extra), tools, extra);
      // A model that drops tool calls when streaming sends nothing: ask again, not streamed.
      if (!step.text.trim() && step.toolCalls.length === 0 && tools.length > 0) {
        return model.step(turns, tools, maxTokens);
      }
      return step;
    },
    async *stream(turns, maxTokens) {
      const body = await runAi(ai, id, {
        messages: toWorkersMessages(turns),
        max_tokens: maxTokens,
        temperature: 0.4,
        stream: true,
      });
      if (!(body instanceof ReadableStream)) {
        // Some models answer in one piece even when asked to stream.
        const whole = body as WorkersAiChunk | null;
        const text = tokenText(whole?.response ?? whole?.choices?.[0]?.delta?.content);
        if (text === null) throw new Error('Workers AI sent no answer');
        yield text;
        return whole?.usage
          ? {
              inputTokens: whole.usage.prompt_tokens ?? 0,
              outputTokens: whole.usage.completion_tokens ?? 0,
            }
          : null;
      }
      let usage: Usage | null = null;
      for await (const data of serverSentData(body)) {
        if (data === '[DONE]') break;
        let chunk: WorkersAiChunk;
        try {
          chunk = JSON.parse(data) as WorkersAiChunk;
        } catch {
          continue;
        }
        const text = tokenText(chunk.response ?? chunk.choices?.[0]?.delta?.content);
        if (text) yield text;
        if (chunk.usage) {
          usage = {
            inputTokens: chunk.usage.prompt_tokens ?? 0,
            outputTokens: chunk.usage.completion_tokens ?? 0,
          };
        }
      }
      return usage;
    },
  };
  return model;
}

/**
 * A streamed piece of the answer as text. Workers AI sends a piece that is
 * only digits ("10", the "2" of CO2) as a JSON number, which must not be dropped.
 */
export function tokenText(value: unknown): string | null {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return null;
}

interface WorkersAiChunk {
  response?: string | number;
  choices?: { delta?: { content?: string | number } }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number };
}

/** The `data:` payloads of a server-sent event stream. */
export async function* serverSentData(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const decoder = new TextDecoder();
  let buffer = '';
  for await (const bytes of body as unknown as AsyncIterable<Uint8Array>) {
    buffer += decoder.decode(bytes, { stream: true });
    let end = buffer.indexOf('\n');
    while (end !== -1) {
      const line = buffer.slice(0, end).replace(/\r$/, '');
      buffer = buffer.slice(end + 1);
      if (line.startsWith('data:')) yield line.slice(5).trim();
      end = buffer.indexOf('\n');
    }
  }
  if (buffer.startsWith('data:')) yield buffer.slice(5).trim();
}

/** Tool calls and usage seen while streaming a step, filled by streamedPieces. */
interface StreamedExtra {
  toolCalls: unknown[];
  usage?: { prompt_tokens?: number; completion_tokens?: number };
}

interface DeltaCall {
  index?: number;
  id?: string;
  name?: string;
  arguments?: unknown;
  function?: { name?: string; arguments?: unknown };
}

/**
 * The text of a streamed step, collecting its tool calls into `extra`: whole
 * calls (Workers AI's tool_calls) or OpenAI-style deltas whose arguments come
 * in pieces, joined by index.
 */
async function* streamedPieces(
  body: ReadableStream<Uint8Array>,
  extra: StreamedExtra,
): AsyncGenerator<string> {
  const byIndex = new Map<number, { id?: string; name: string; args: string; obj?: unknown }>();
  for await (const data of serverSentData(body)) {
    if (data === '[DONE]') break;
    let chunk: WorkersAiChunk & {
      tool_calls?: DeltaCall[];
      choices?: { delta?: { content?: string | number; tool_calls?: DeltaCall[] } }[];
    };
    try {
      chunk = JSON.parse(data);
    } catch {
      continue;
    }
    const text = tokenText(chunk.response ?? chunk.choices?.[0]?.delta?.content);
    if (text) yield text;
    if (chunk.usage) extra.usage = chunk.usage;
    for (const raw of chunk.tool_calls ?? []) extra.toolCalls.push(raw);
    for (const d of chunk.choices?.[0]?.delta?.tool_calls ?? []) {
      const i = d.index ?? byIndex.size;
      const at = byIndex.get(i) ?? { name: '', args: '' };
      if (d.id) at.id = d.id;
      const name = d.function?.name ?? d.name;
      if (name) at.name += name;
      const args = d.function?.arguments ?? d.arguments;
      if (typeof args === 'string') at.args += args;
      else if (args && typeof args === 'object') at.obj = args;
      byIndex.set(i, at);
    }
  }
  for (const c of byIndex.values()) {
    extra.toolCalls.push({ id: c.id, name: c.name, arguments: c.obj ?? c.args });
  }
}
