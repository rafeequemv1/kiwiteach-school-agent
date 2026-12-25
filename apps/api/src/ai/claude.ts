import Anthropic from '@anthropic-ai/sdk';
import { ApiError } from '../errors';
import type { ChatModel, Turn } from './model';
import { type ModelId, outputCap, type Usage } from './models';
import type { StepResult, ToolSpec } from './tool-calls';

/**
 * Claude, called with KiwiTeach's own key (the ANTHROPIC_API_KEY secret,
 * decision 0034). Same interface as the Workers AI models, so the agent loop,
 * the budget and the approval cards work as before.
 */

type Param = Anthropic.Beta.BetaMessageParam;
type Request = Anthropic.Beta.MessageCreateParamsNonStreaming;

/** A teacher waits at most this long for one step; the answer has its own deadline. */
const TIMEOUT_MS = 100_000;

const REFUSED =
  'I cannot help with that request. Try asking in another way, or ask for something else for your class.';

/** Claude's own blocks for a step (its thinking included), sent back unchanged with the results. */
const blocksOf = (t: Turn) => t.raw as Anthropic.Beta.BetaContentBlockParam[] | undefined;

/** The loop's turns as a system prompt and messages. */
export function toClaudeMessages(turns: Turn[]): { system: string; messages: Param[] } {
  const system: string[] = [];
  const messages: Param[] = [];
  for (const t of turns) {
    if (t.role === 'system') {
      system.push(t.content);
    } else if (t.role === 'tool') {
      const result: Anthropic.Beta.BetaToolResultBlockParam = {
        type: 'tool_result',
        tool_use_id: t.toolCallId ?? '',
        content: t.content,
      };
      // All results of one step go back together, in one user message.
      const last = messages.at(-1);
      const list = last?.role === 'user' && Array.isArray(last.content) ? last.content : null;
      if (list?.every((b) => b.type === 'tool_result')) list.push(result);
      else messages.push({ role: 'user', content: [result] });
    } else if (t.role === 'assistant' && t.toolCalls?.length) {
      messages.push({
        role: 'assistant',
        content:
          blocksOf(t) ??
          t.toolCalls.map((c) => ({
            type: 'tool_use' as const,
            id: c.id,
            name: c.name,
            input: c.arguments,
          })),
      });
    } else if (t.content.trim() && (t.role === 'user' || messages.length > 0)) {
      // A conversation starts with the teacher, and empty messages are refused.
      messages.push({ role: t.role, content: t.content });
    }
  }
  return { system: system.join('\n\n'), messages };
}

const toClaudeTools = (tools: ToolSpec[]): Anthropic.Beta.BetaTool[] =>
  tools.map((t) => ({
    name: t.name,
    description: t.description,
    input_schema: t.parameters,
  }));

export function usageOf(u: Anthropic.Beta.BetaUsage): Usage {
  const cacheRead = u.cache_read_input_tokens ?? 0;
  const cacheWrite = u.cache_creation_input_tokens ?? 0;
  return {
    inputTokens: u.input_tokens + cacheRead + cacheWrite,
    outputTokens: u.output_tokens,
    cacheReadTokens: cacheRead,
    cacheWriteTokens: cacheWrite,
  };
}

/** A finished message as the loop's step. Tools run only when Claude stopped to call them. */
export function stepOf(message: Anthropic.Beta.BetaMessage): StepResult {
  const text = message.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
  const usage = usageOf(message.usage);
  if (message.stop_reason === 'refusal') return { text: text || REFUSED, toolCalls: [], usage };
  if (message.stop_reason !== 'tool_use') return { text, toolCalls: [], usage };
  return {
    text: '',
    toolCalls: message.content.flatMap((b) =>
      b.type === 'tool_use'
        ? [{ id: b.id, name: b.name, arguments: (b.input ?? {}) as Record<string, unknown> }]
        : [],
    ),
    usage,
    raw: message.content,
  };
}

/** A failure the teacher can act on, or the error itself. */
function explain(err: unknown): unknown {
  if (err instanceof Anthropic.AuthenticationError) {
    return new ApiError(503, 'ai_key_rejected', 'Claude did not accept the API key.');
  }
  return err;
}

export function claudeModel(
  id: ModelId,
  apiKey: string,
  /** Tests pass their own. */
  fetcher?: typeof fetch,
): ChatModel {
  const client = new Anthropic({
    apiKey,
    timeout: TIMEOUT_MS,
    ...(fetcher && { fetch: fetcher }),
  });
  /** The tools of this answer: its last step may not call them but must still name them. */
  let offered: ToolSpec[] = [];

  function request(turns: Turn[], tools: ToolSpec[], maxTokens: number): Request {
    const { system, messages } = toClaudeMessages(turns);
    if (tools.length > 0) offered = tools;
    const usedTools = turns.some((t) => t.role === 'tool');
    const list = tools.length > 0 || usedTools ? toClaudeTools(offered) : [];
    // Claude Sonnet and Opus can hand a declined request to another Claude model; Haiku cannot.
    const fallback = !id.includes('haiku');
    return {
      model: id,
      max_tokens: outputCap(id, maxTokens),
      system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
      messages,
      // Tools come first in the prompt and rarely change: cached apart from the rest.
      ...(list.length > 0 && {
        tools: list.map((t, i) =>
          i === list.length - 1 ? { ...t, cache_control: { type: 'ephemeral' as const } } : t,
        ),
      }),
      ...(list.length > 0 && tools.length === 0 && { tool_choice: { type: 'none' as const } }),
      output_config: { effort: list.length > 0 ? 'medium' : 'low' },
      ...(fallback && {
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default' as const,
      }),
    };
  }

  /** Streams the text and returns the whole message. */
  async function* run(body: Request): AsyncGenerator<string, Anthropic.Beta.BetaMessage> {
    const stream = client.beta.messages.stream(body);
    try {
      for await (const event of stream) {
        if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
          yield event.delta.text;
        }
      }
      return await stream.finalMessage();
    } catch (err) {
      throw explain(err);
    } finally {
      // The teacher stopped the answer: stop paying for it. Does nothing once finished.
      stream.abort();
    }
  }

  async function* streamStep(turns: Turn[], tools: ToolSpec[], maxTokens: number) {
    return stepOf(yield* run(request(turns, tools, maxTokens)));
  }

  return {
    id,
    streamStep,
    async step(turns, tools, maxTokens) {
      const gen = streamStep(turns, tools, maxTokens);
      for (;;) {
        const next = await gen.next();
        if (next.done) return next.value;
      }
    },
    async *stream(turns, maxTokens) {
      const message = yield* run(request(turns, [], maxTokens));
      if (message.stop_reason === 'refusal' && !message.content.some((b) => b.type === 'text')) {
        yield REFUSED;
      }
      return usageOf(message.usage);
    },
  };
}
