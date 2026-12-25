import { parseStep, type StepResult, type ToolSpec } from './tool-calls';
import { brokenCallAt } from './tool-text';

/**
 * Streaming one step of the agent loop. The model may answer, call a tool
 * through the tool interface, or write the call as text (tool-calls.ts reads
 * those). Text is shown as it arrives only while it cannot be the start of a
 * written call: a reply that opens like JSON or a tag is held whole, and text
 * from a known tool name followed by "(" (or a JSON line, or a <function= tag)
 * on is held until the step ends. If the finished step turns out to be a call
 * after some text was shown, the caller clears that text (a 'reset' event).
 */

/**
 * How far into `text` it is safe to show, given the tool names that could be
 * called, and whether what follows looks like a written call (hold it all).
 */
export function safeEnd(text: string, known: ReadonlySet<string>): { end: number; hold: boolean } {
  if (known.size === 0) return { end: text.length, hold: false };
  const start = text.trimStart();
  if (start === '') return { end: 0, hold: false };
  if (/^[{[<`]/.test(start)) return { end: 0, hold: true };
  let end = text.length;
  let hold = false;
  const cut = (i: number, suspicious = true) => {
    if (i < 0 || i >= end) return;
    end = i;
    hold = suspicious;
  };
  cut(text.indexOf('<function='));
  cut(text.indexOf('<|'));
  cut(text.search(/\n\s*[{[`]/));
  for (const m of text.matchAll(/\b([A-Za-z_]\w*)\s*\(/g)) {
    if (known.has(m[1] ?? '')) {
      // Also hold a "[" just before it: "[list_chapters(…)]".
      const at = m.index ?? 0;
      cut(at > 0 && text[at - 1] === '[' ? at - 1 : at);
      break;
    }
  }
  // The last word may be the start of a tool name or a tag: wait for the next piece.
  if (!hold) cut(Math.max(text.lastIndexOf(' '), text.lastIndexOf('\n')) + 1, false);
  return { end, hold };
}

/** Text to show from a step as it streams; never takes back what it showed. */
export class TextGate {
  private text = '';
  private shown = 0;
  private holding = false;

  constructor(private readonly known: ReadonlySet<string>) {}

  /** Adds a piece; returns the new text that is safe to show now. */
  push(piece: string): string {
    this.text += piece;
    if (this.holding) return '';
    const { end, hold } = safeEnd(this.text, this.known);
    // Once something that may be a call is held, hold the rest too, until the end.
    this.holding = hold;
    if (end <= this.shown) return '';
    const out = this.text.slice(this.shown, end);
    this.shown = end;
    return out;
  }

  /** Characters already shown. */
  get shownChars(): number {
    return this.shown;
  }
}

export interface StreamIo {
  /** Text the teacher may see now. */
  text(piece: string): Promise<void>;
  /** The shown text was the start of a call, not the answer: take it back. */
  reset(): Promise<void>;
  gone(): boolean;
  deadline: number;
}

export interface StreamedStep {
  step: StepResult;
  /** Text shown while streaming (all of the answer, unless stopped). */
  shown: string;
  stopped: boolean;
}

class Late extends Error {}

function beforeDeadline<T>(work: Promise<T>, deadline: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Late()), Math.max(0, deadline - Date.now()));
  });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

export const isLate = (err: unknown) => err instanceof Late;

/**
 * Runs one streamed step: shows its text through the gate as it arrives and
 * returns the parsed step. Stops (keeping what was shown) when the teacher
 * leaves or the deadline passes; a model error is thrown to the caller.
 */
export async function runStreamedStep(
  gen: AsyncGenerator<string, StepResult>,
  tools: ToolSpec[],
  io: StreamIo,
  /** Names never shown as a written call, even on a step that offers no tools. */
  names: ReadonlySet<string> = new Set(tools.map((t) => t.name)),
): Promise<StreamedStep> {
  const gate = new TextGate(names);
  let shown = '';
  for (;;) {
    const next = await beforeDeadline(gen.next(), io.deadline);
    if (next.done) {
      const step = next.value;
      if (step.toolCalls.length > 0) {
        if (shown) await io.reset();
        return { step, shown: '', stopped: false };
      }
      // A call that could not be read is left out of the answer; the loop asks for it again.
      const broken = brokenCallAt(step.text, names);
      const text = broken < 0 ? step.text : step.text.slice(0, broken).trimEnd();
      const rest = text.slice(gate.shownChars);
      if (rest) await io.text(rest);
      return {
        step: broken < 0 ? step : { ...step, text, brokenCall: true },
        shown: text,
        stopped: false,
      };
    }
    const piece = gate.push(next.value);
    if (piece) {
      shown += piece;
      await io.text(piece);
    }
    if (io.gone() || Date.now() > io.deadline) {
      await gen.return({ text: shown, toolCalls: [], usage: null });
      return { step: { text: shown, toolCalls: [], usage: null }, shown, stopped: true };
    }
  }
}

/** Streams a step from pieces of text, the way a model writes it, parsing it at the end. */
export async function* textStep(
  pieces: AsyncIterable<string> | Iterable<string>,
  tools: ToolSpec[],
  extra: {
    toolCalls?: unknown[];
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  } = {},
): AsyncGenerator<string, StepResult> {
  let text = '';
  for await (const p of pieces) {
    text += p;
    yield p;
  }
  return parseStep(
    {
      response: text,
      ...(extra.toolCalls?.length && { tool_calls: extra.toolCalls }),
      ...(extra.usage && { usage: extra.usage }),
    },
    tools,
  );
}
