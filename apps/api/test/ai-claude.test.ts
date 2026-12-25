import { describe, expect, it } from 'vitest';
import { claudeModel, toClaudeMessages } from '../src/ai/claude';
import type { Turn } from '../src/ai/model';
import { costMicros } from '../src/ai/models';
import type { ToolSpec } from '../src/ai/tool-calls';

const tools = [
  { name: 'list_chapters', description: 'd', parameters: { type: 'object', properties: {} } },
] as unknown as ToolSpec[];

const usage = {
  input_tokens: 100,
  output_tokens: 1,
  cache_read_input_tokens: 1000,
  cache_creation_input_tokens: 0,
};

/** Claude's event stream for one message with these blocks. */
function sse(blocks: Record<string, unknown>[], stop: string): Response {
  const events: Record<string, unknown>[] = [
    {
      type: 'message_start',
      message: {
        id: 'msg_1',
        type: 'message',
        role: 'assistant',
        model: 'claude-haiku-5-5',
        content: [],
        stop_reason: null,
        stop_sequence: null,
        usage,
      },
    },
  ];
  blocks.forEach((b, index) => {
    if (b.type === 'text') {
      events.push({ type: 'content_block_start', index, content_block: { ...b, text: '' } });
      events.push({
        type: 'content_block_delta',
        index,
        delta: { type: 'text_delta', text: b.text },
      });
    } else if (b.type === 'tool_use') {
      events.push({ type: 'content_block_start', index, content_block: { ...b, input: {} } });
      const partial_json = JSON.stringify(b.input);
      events.push({
        type: 'content_block_delta',
        index,
        delta: { type: 'input_json_delta', partial_json },
      });
    } else {
      events.push({ type: 'content_block_start', index, content_block: b });
    }
    events.push({ type: 'content_block_stop', index });
  });
  events.push({
    type: 'message_delta',
    delta: { stop_reason: stop, stop_sequence: null },
    usage: { ...usage, output_tokens: 50 },
  });
  events.push({ type: 'message_stop' });
  return new Response(
    events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join(''),
    { headers: { 'content-type': 'text/event-stream' } },
  );
}

/** A model whose requests are kept, answered with the given responses in turn. */
function model(id: string, answers: (() => Response)[]) {
  const sent: { url: string; body: Record<string, unknown>; headers: Headers }[] = [];
  const fetcher = (async (url: string | URL | Request, init?: RequestInit) => {
    sent.push({
      url: String(url),
      body: JSON.parse(String(init?.body)),
      headers: new Headers(init?.headers),
    });
    return (answers.shift() ?? (() => new Response('{}', { status: 500 })))();
  }) as typeof fetch;
  return { claude: claudeModel(id, 'test-key', fetcher), sent };
}

const start: Turn[] = [
  { role: 'system', content: 'Rules' },
  { role: 'assistant', content: 'An answer whose question is no longer sent' },
  { role: 'user', content: 'Which chapters?' },
];

describe('Claude', () => {
  it('starts with the teacher and puts one step’s results in one message', () => {
    const { system, messages } = toClaudeMessages([
      ...start,
      {
        role: 'assistant',
        content: '[]',
        toolCalls: [
          { id: 'a', name: 'list_chapters', arguments: {} },
          { id: 'b', name: 'list_chapters', arguments: { subject: 'Physics' } },
        ],
      },
      { role: 'tool', toolCallId: 'a', content: 'one' },
      { role: 'tool', toolCallId: 'b', content: 'two' },
    ]);
    expect(system).toBe('Rules');
    expect(messages.map((m) => m.role)).toEqual(['user', 'assistant', 'user']);
    expect(messages[2]?.content).toHaveLength(2);
  });

  it('calls a tool, then answers with its own blocks sent back unchanged', async () => {
    const thinking = { type: 'thinking', thinking: '', signature: 'sig' };
    const call = {
      type: 'tool_use',
      id: 't1',
      name: 'list_chapters',
      input: { subject: 'Physics' },
    };
    const { claude, sent } = model('claude-haiku-5-5', [
      () => sse([thinking, call], 'tool_use'),
      () => sse([{ type: 'text', text: 'Two chapters.' }], 'end_turn'),
    ]);
    const first = await claude.step(start, tools, 1000);
    expect(first.toolCalls).toEqual([
      { id: 't1', name: 'list_chapters', arguments: { subject: 'Physics' } },
    ]);
    const turns: Turn[] = [
      ...start,
      { role: 'assistant', content: '[]', toolCalls: first.toolCalls, raw: first.raw },
      { role: 'tool', toolCallId: 't1', content: 'rows' },
    ];
    const last = await claude.step(turns, [], 1000);
    expect(last.text).toBe('Two chapters.');
    expect(last.usage).toMatchObject({
      inputTokens: 1100,
      outputTokens: 50,
      cacheReadTokens: 1000,
    });

    const body = sent[1]?.body as {
      messages: { content: unknown[] }[];
      tools: unknown[];
      tool_choice: unknown;
    };
    expect(body.messages[1]?.content).toMatchObject([{ type: 'thinking', signature: 'sig' }, call]);
    // The last step may not call tools, but must still name the ones it used.
    expect(body.tools).toEqual(sent[0]?.body.tools);
    expect(body.tool_choice).toEqual({ type: 'none' });
    expect(sent[0]?.headers.get('authorization')).toBe('Bearer test-key');
    expect(sent[0]?.body).not.toHaveProperty('temperature');
    expect(sent[0]?.body).not.toHaveProperty('fallbacks');
  });

  it('runs no tool from a cut-off answer, and asks for a fallback on Sonnet', async () => {
    const { claude, sent } = model('claude-sonnet-5-6', [
      () => sse([{ type: 'tool_use', id: 't', name: 'list_chapters', input: {} }], 'max_tokens'),
    ]);
    expect((await claude.step(start, tools, 1000)).toolCalls).toEqual([]);
    expect(sent[0]?.body.fallbacks).toBe('default');
  });

  it('says so when Claude declines, and names a rejected key', async () => {
    const declined = model('claude-haiku-5-5', [() => sse([], 'refusal')]).claude;
    expect((await declined.step(start, tools, 1000)).text).toContain('cannot help');
    const denied = model('claude-haiku-5-5', [
      () =>
        Response.json(
          { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } },
          { status: 401 },
        ),
    ]).claude;
    await expect(denied.step(start, tools, 1000)).rejects.toMatchObject({
      code: 'ai_key_rejected',
    });
  });

  it('charges cached tokens at the cache price', () => {
    const u = { inputTokens: 1_000_000, outputTokens: 0, cacheReadTokens: 1_000_000 };
    expect(costMicros('claude-haiku-5-5', u)).toBe(10_000);
    expect(costMicros('claude-haiku-5-5', { inputTokens: 1_000_000, outputTokens: 0 })).toBe(
      100_000,
    );
  });
});
