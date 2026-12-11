import { demoModel } from '../demo/model';
import type { Bindings } from '../env';

/**
 * The chat model behind an interface, so the route does not care whether it
 * is Workers AI or the fake used in tests and the smoke test.
 */

export interface Turn {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface Usage {
  inputTokens: number;
  outputTokens: number;
}

export interface ChatModel {
  readonly id: string;
  /** Yields text as it arrives; returns token counts if the model reports them. */
  stream(turns: Turn[], maxTokens: number): AsyncGenerator<string, Usage | null>;
}

/** Workers AI model for the chat, unless AI_CHAT_MODEL names another. */
export const DEFAULT_MODEL = '@cf/meta/llama-4-scout-17b-16e-instruct';

/**
 * Price per million tokens in micro-dollars, used to reserve and book spend
 * against each school's budget. These are estimates on the high side; check
 * Cloudflare's Workers AI pricing when changing models.
 */
const PRICES: Record<string, { input: number; output: number }> = {
  [DEFAULT_MODEL]: { input: 300_000, output: 900_000 },
  // Demo accounts get canned answers (demo/model.ts): nothing is spent.
  demo: { input: 0, output: 0 },
};
const FALLBACK_PRICE = { input: 1_000_000, output: 3_000_000 };

/** Cost in whole micro-dollars (at least 1). */
export function costMicros(model: string, usage: Usage): number {
  const p = PRICES[model] ?? FALLBACK_PRICE;
  return Math.max(
    1,
    Math.ceil((usage.inputTokens * p.input + usage.outputTokens * p.output) / 1_000_000),
  );
}

/** A rough token count: about four characters a token. */
export const estimateTokens = (text: string) => Math.ceil(text.length / 4);

export function chatModel(env: Bindings, demo = false): ChatModel {
  if (demo) return demoModel;
  if (env.AI_FAKE === '1' && env.APP_ENV !== 'production') return fakeModel;
  return workersAi(env.AI, env.AI_CHAT_MODEL || DEFAULT_MODEL);
}

type RunAi = { run(model: string, input: unknown): Promise<unknown> };

function workersAi(ai: Ai, id: string): ChatModel {
  return {
    id,
    async *stream(turns, maxTokens) {
      const body = await (ai as unknown as RunAi).run(id, {
        messages: turns,
        max_tokens: maxTokens,
        temperature: 0.4,
        stream: true,
      });
      if (!(body instanceof ReadableStream)) {
        // Some models answer in one piece even when asked to stream.
        const whole = body as WorkersAiChunk | null;
        const text = whole?.response ?? whole?.choices?.[0]?.delta?.content;
        if (typeof text !== 'string') throw new Error('Workers AI sent no answer');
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
        const text = chunk.response ?? chunk.choices?.[0]?.delta?.content ?? '';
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
}

interface WorkersAiChunk {
  response?: string;
  choices?: { delta?: { content?: string } }[];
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

/**
 * A stand-in model for tests and the smoke test (AI_FAKE=1, never in
 * production): echoes the question, cites the first passage if it has one,
 * and streams in small pieces.
 */
const fakeModel: ChatModel = {
  id: 'fake',
  async *stream(turns) {
    const question = turns.at(-1)?.content ?? '';
    const system = turns.find((t) => t.role === 'system')?.content ?? '';
    const grounded = system.includes('[C1]');
    const skill = /\nSkill: (.+)\n/.exec(system)?.[1];
    const notes = (/<memory>\n([\s\S]*?)\n<\/memory>/.exec(system)?.[1] ?? '').split('\n');
    const reply = `**Answer.** You asked: ${question.slice(0, 80)}. The area is $\\pi r^2$.${
      grounded ? ' This is in the chapter [C1].' : ''
    }${skill ? ` Using the skill ${skill}.` : ''}${
      notes[0] ? ` I remember ${notes.length} note${notes.length === 1 ? '' : 's'}.` : ''
    }`;
    const made = system.includes('Format: slides.')
      ? '\n\n```slides\n# Atoms\n- What everything is made of\n---\n# Parts of an atom\n- Protons and neutrons in the nucleus\n- Electrons around it\nNotes: Draw it on the board\n```'
      : system.includes('Format: mind map.')
        ? '\n\n```mindmap\n- Atoms\n  - Particles\n    - Protons\n    - Electrons\n  - Models\n    - Bohr model\n```'
        : '';
    const all = reply + made;
    for (let i = 0; i < all.length; i += 12) {
      yield all.slice(i, i + 12);
      await new Promise((r) => setTimeout(r, 5));
    }
    return { inputTokens: estimateTokens(turns.map((t) => t.content).join('')), outputTokens: 30 };
  },
};
