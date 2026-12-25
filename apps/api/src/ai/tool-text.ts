/**
 * Tool calls and answers as models write them in text, when they do not use
 * the structured tool_calls field. Each Workers AI model family has its own
 * habit; only known tool names count, so ordinary prose is never run.
 * Pure functions (no Worker imports), unit-tested with fixtures.
 */

import type { ToolCall } from './tool-calls';

export interface RawCall {
  id?: unknown;
  call_id?: unknown;
  name?: unknown;
  arguments?: unknown;
  parameters?: unknown;
  function?: { name?: unknown; arguments?: unknown };
}

export function argsOf(raw: unknown): Record<string, unknown> {
  if (typeof raw === 'string') {
    try {
      return argsOf(JSON.parse(raw));
    } catch {
      return {};
    }
  }
  return raw && typeof raw === 'object' && !Array.isArray(raw)
    ? (raw as Record<string, unknown>)
    : {};
}

export function toCall(raw: RawCall, i: number, known: Set<string>): ToolCall | null {
  const name = raw.function?.name ?? raw.name;
  if (typeof name !== 'string' || !known.has(name)) return null;
  const id = typeof raw.call_id === 'string' && raw.call_id ? raw.call_id : raw.id;
  return {
    id: typeof id === 'string' && id ? id.slice(0, 40) : `call_${i + 1}`,
    name,
    arguments: argsOf(raw.function?.arguments ?? raw.arguments ?? raw.parameters),
  };
}

/** Calls from a parsed JSON value: one call object or a list of them. */
function callsOf(parsed: unknown, known: Set<string>, start = 0): ToolCall[] {
  const list = (Array.isArray(parsed) ? parsed : [parsed]) as RawCall[];
  return list.flatMap((raw, i) => {
    const call = raw && typeof raw === 'object' ? toCall(raw, start + i, known) : null;
    return call ? [call] : [];
  });
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/**
 * The answer without reasoning or chat-template tokens: Qwen's <think>…</think>,
 * and gpt-oss's Harmony channels (only the final channel is the answer).
 */
export function cleanText(text: string): string {
  let s = text.replace(/<think>[\s\S]*?(?:<\/think>|$)/g, '');
  const final = /<\|channel\|>\s*final\s*<\|message\|>([\s\S]*?)(?:<\|(?:end|return)\|>|$)/.exec(s);
  if (final) s = final[1] ?? '';
  else if (s.includes('<|channel|>')) {
    s = s.replace(/<\|channel\|>\s*analysis[\s\S]*?(?:<\|end\|>|$)/g, '');
  }
  return s.replace(/<\|(?:start|end|return|message|call)\|>/g, '').trim();
}

/**
 * Calls wrapped in a model's own tags: Qwen's <tool_call>{…}</tool_call>,
 * Mistral's [TOOL_CALLS][{…}] (or [TOOL_CALLS]name[ARGS]{…}), and gpt-oss's
 * Harmony `to=functions.name … <|message|>{…}`.
 */
export function taggedCalls(text: string, known: Set<string>): ToolCall[] {
  const calls: ToolCall[] = [];
  for (const m of text.matchAll(/<tool_call>\s*([\s\S]*?)\s*(?:<\/tool_call>|$)/g)) {
    calls.push(...callsOf(parseJson(m[1] ?? ''), known, calls.length));
  }
  for (const m of text.matchAll(/\[TOOL_CALLS\]\s*(\[[\s\S]*\]|\{[\s\S]*\})/g)) {
    calls.push(...callsOf(parseJson(m[1] ?? ''), known, calls.length));
  }
  for (const m of text.matchAll(
    /\[TOOL_CALLS\]\s*([A-Za-z_]\w*)\s*\[ARGS\]\s*(\{[\s\S]*?\})(?=\s*\[TOOL_CALLS\]|\s*$)/g,
  )) {
    const name = m[1] ?? '';
    if (known.has(name))
      calls.push({ id: `call_${calls.length + 1}`, name, arguments: argsOf(m[2]) });
  }
  for (const m of text.matchAll(
    /to=functions\.([A-Za-z_]\w*)[^<]*(?:<\|constrain\|>\s*json\s*)?<\|message\|>\s*(\{[\s\S]*?\})\s*(?:<\|call\|>|<\|end\|>|$)/g,
  )) {
    const name = m[1] ?? '';
    if (known.has(name))
      calls.push({ id: `call_${calls.length + 1}`, name, arguments: argsOf(m[2]) });
  }
  return calls;
}

/** One `key="value"` or `key=12` argument of a call written like Python. */
const KWARG = /([A-Za-z_]\w*)\s*=\s*(?:"([^"]*)"|'([^']*)'|(-?\d+(?:\.\d+)?)|(true|false))/g;

/**
 * Calls written inside the prose, as Llama models sometimes do instead of
 * tool_calls: `[list_chapters(className="Class 11", subject="Physics")]`,
 * `<function=list_chapters>{"subject":"Physics"}</function>`, or a JSON call
 * on a line of its own.
 */
export function writtenCalls(text: string, known: Set<string>): ToolCall[] {
  const calls: ToolCall[] = [];
  for (const m of text.matchAll(/<function=([A-Za-z_]\w*)>\s*(\{[\s\S]*?\})\s*<\/function>/g)) {
    const name = m[1] ?? '';
    if (known.has(name))
      calls.push({ id: `call_${calls.length + 1}`, name, arguments: argsOf(m[2]) });
  }
  for (const m of text.matchAll(/\b([A-Za-z_]\w*)\(([^()]*)\)/g)) {
    const name = m[1] ?? '';
    if (!known.has(name)) continue;
    const args: Record<string, unknown> = {};
    for (const a of (m[2] ?? '').matchAll(KWARG)) {
      const [, key, dq, sq, num, bool] = a;
      if (!key) continue;
      args[key] = dq ?? sq ?? (num !== undefined ? Number(num) : bool === 'true');
    }
    calls.push({ id: `call_${calls.length + 1}`, name, arguments: args });
  }
  if (calls.length > 0) return calls;
  // A JSON call (or a list of them) after some prose, on one line or many.
  for (const block of jsonBlocks(text))
    calls.push(...callsOf(parseJson(block), known, calls.length));
  return calls.length > 0 ? calls : looseCalls(text, known);
}

/** A call as JSON whose quotes went wrong: `{"name:list_chapters,arguments:{className:Plus 1"}}`. */
const LOOSE_CALL =
  /\{\s*["']?name["']?\s*:\s*["']?([A-Za-z_]\w*)["']?\s*,\s*["']?(?:arguments|parameters)["']?\s*:\s*["']?\{([^{}]*)\}/g;
const LOOSE_ARG = /["']?([A-Za-z_]\w*)["']?\s*:\s*["']?([^,"'{}[\]]*)["']?/g;

/** Calls with broken quotes and only plain values, as Llama models sometimes write them. */
export function looseCalls(text: string, known: Set<string>): ToolCall[] {
  const calls: ToolCall[] = [];
  for (const m of text.matchAll(LOOSE_CALL)) {
    const name = m[1] ?? '';
    // Lists inside: too much to guess. The loop asks for the call again (hasBrokenCall).
    if (!known.has(name) || /[[\]]/.test(m[2] ?? '')) continue;
    const args: Record<string, unknown> = {};
    for (const a of (m[2] ?? '').matchAll(LOOSE_ARG)) {
      const value = (a[2] ?? '').trim();
      if (a[1] && value) args[a[1]] = value;
    }
    calls.push({ id: `call_${calls.length + 1}`, name, arguments: args });
  }
  return calls;
}

/** Where a call written as text starts, for a call that could not be read; -1 when there is none. */
export function brokenCallAt(text: string, known: ReadonlySet<string>): number {
  for (const m of text.matchAll(
    /(?:\[\s*)?\{\s*["']?(?:name|function|type)["']?\s*:[^\n]{0,80}?([A-Za-z_]\w*)["']?\s*,\s*["']?(?:arguments|parameters|function)/g,
  )) {
    if (known.has(m[1] ?? '')) return m.index;
  }
  for (const m of text.matchAll(/<(?:tool_call|function=\w+)>|<\|\w+\|?>|\[TOOL_CALLS\]/g)) {
    return m.index;
  }
  return -1;
}

/**
 * Balanced JSON-looking blocks that start a line: `{…}` or `[…]`, across
 * lines, skipping brackets inside strings.
 */
export function jsonBlocks(text: string): string[] {
  const blocks: string[] = [];
  let after = -1;
  for (const m of text.matchAll(/(?:^|\n)[ \t]*(?:```(?:json)?\s*)?([[{])/g)) {
    const from = (m.index ?? 0) + m[0].length - 1;
    if (from <= after) continue; // inside the block before
    const end = balancedEnd(text, from);
    if (end > from) {
      blocks.push(text.slice(from, end + 1));
      after = end;
    }
  }
  return blocks;
}

function balancedEnd(text: string, from: number): number {
  let depth = 0;
  let inString = false;
  for (let i = from; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (ch === '\\') i++;
      else if (ch === '"') inString = false;
    } else if (ch === '"') inString = true;
    else if (ch === '{' || ch === '[') depth++;
    else if (ch === '}' || ch === ']') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/**
 * Any call written as text: the whole reply as JSON ({"name": …,
 * "parameters": …} or <|python_tag|>{…}), a model's tags, or calls in prose.
 * `raw` is the reply before cleanText, since Harmony calls live in the tokens.
 */
export function callsInText(raw: string, known: Set<string>): ToolCall[] {
  const tagged = taggedCalls(raw, known);
  if (tagged.length > 0) return tagged;
  const text = cleanText(raw);
  const body = text
    .replace(/^<\|python_tag\|>/, '')
    .replace(/^```(?:json)?\s*|\s*```$/g, '')
    .trim();
  if (!body.startsWith('{') && !body.startsWith('[')) return writtenCalls(text, known);
  const calls = callsOf(parseJson(body), known);
  return calls.length > 0 ? calls : looseCalls(body, known);
}
