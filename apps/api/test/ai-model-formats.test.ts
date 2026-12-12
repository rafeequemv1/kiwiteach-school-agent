import { describe, expect, it } from 'vitest';
import { apiOf, STREAM_MODELS, TOOL_MODELS } from '../src/ai/model';
import { parseStep, stepBody, toResponsesInput, type WireTurn } from '../src/ai/tool-calls';
import { cleanText, taggedCalls } from '../src/ai/tool-text';

/**
 * Reply shapes of each Workers AI model family the agent may run, as their
 * APIs document them: the parser must read the calls and the answer from all.
 */

const known = new Set(['list_classes', 'list_chapters']);
const tools = [...known].map((name) => ({
  name,
  description: name,
  parameters: { type: 'object' as const, properties: {} },
}));

describe('reply shapes', () => {
  it('Workers AI native (Llama): top-level tool_calls with object arguments', () => {
    const step = parseStep(
      {
        response: null,
        tool_calls: [{ name: 'list_chapters', arguments: { subject: 'Physics' } }],
        usage: { prompt_tokens: 900, completion_tokens: 20 },
      },
      tools,
    );
    expect(step.toolCalls).toEqual([
      { id: 'call_1', name: 'list_chapters', arguments: { subject: 'Physics' } },
    ]);
    expect(step.usage).toEqual({ inputTokens: 900, outputTokens: 20 });
  });

  it('OpenAI chat completions (Qwen, Mistral, gpt-oss via messages): choices[0].message.tool_calls', () => {
    const step = parseStep(
      {
        choices: [
          {
            message: {
              role: 'assistant',
              content: null,
              reasoning_content: 'The teacher wants classes.',
              tool_calls: [
                {
                  id: 'chatcmpl-tool-abc',
                  type: 'function',
                  function: { name: 'list_classes', arguments: '{"query":"9"}' },
                },
              ],
            },
          },
        ],
        usage: { prompt_tokens: 1000, completion_tokens: 30 },
      },
      tools,
    );
    expect(step.toolCalls).toEqual([
      { id: 'chatcmpl-tool-abc', name: 'list_classes', arguments: { query: '9' } },
    ]);
  });

  it('OpenAI Responses (gpt-oss): function_call output items, reasoning ignored', () => {
    const body = {
      id: 'resp_1',
      object: 'response',
      output: [
        {
          id: 'rs_1',
          type: 'reasoning',
          content: [{ type: 'reasoning_text', text: 'I should list classes.' }],
          summary: [],
        },
        {
          id: 'fc_1',
          type: 'function_call',
          call_id: 'call_xyz',
          name: 'list_classes',
          arguments: '{}',
          status: 'completed',
        },
      ],
      usage: { input_tokens: 1200, output_tokens: 40, total_tokens: 1240 },
    };
    const step = parseStep(body, tools);
    expect(step.toolCalls).toEqual([{ id: 'call_xyz', name: 'list_classes', arguments: {} }]);
    expect(step.text).toBe('');
    expect(step.usage).toEqual({ inputTokens: 1200, outputTokens: 40 });
  });

  it('OpenAI Responses (gpt-oss): the answer from message output_text parts', () => {
    const step = parseStep(
      {
        output: [
          { type: 'reasoning', content: [{ type: 'reasoning_text', text: 'Think.' }] },
          {
            type: 'message',
            role: 'assistant',
            content: [{ type: 'output_text', text: 'Class 9 B has 42 students.', annotations: [] }],
          },
        ],
        usage: { input_tokens: 10, output_tokens: 8 },
      },
      tools,
    );
    expect(step.text).toBe('Class 9 B has 42 students.');
    expect(step.toolCalls).toEqual([]);
  });

  it('Qwen: <think> reasoning stripped, <tool_call> tags read', () => {
    const text =
      '<think>\nI need the classes.\n</think>\n\n<tool_call>\n{"name": "list_classes", "arguments": {}}\n</tool_call>';
    expect(parseStep({ response: text }, tools).toolCalls).toEqual([
      { id: 'call_1', name: 'list_classes', arguments: {} },
    ]);
    expect(parseStep({ response: '<think>hmm</think>\n\nOsmosis is…' }, tools).text).toBe(
      'Osmosis is…',
    );
  });

  it('Mistral: [TOOL_CALLS] in both its JSON and [ARGS] forms', () => {
    expect(
      taggedCalls(
        '[TOOL_CALLS][{"name": "list_chapters", "arguments": {"query": "optics"}}]',
        known,
      ),
    ).toEqual([{ id: 'call_1', name: 'list_chapters', arguments: { query: 'optics' } }]);
    expect(taggedCalls('[TOOL_CALLS]list_classes[ARGS]{"query": "9"}', known)).toEqual([
      { id: 'call_1', name: 'list_classes', arguments: { query: '9' } },
    ]);
  });

  it('gpt-oss Harmony tokens leaking into text: calls read, final channel kept', () => {
    const call =
      '<|channel|>analysis<|message|>Need classes.<|end|><|start|>assistant<|channel|>commentary to=functions.list_classes <|constrain|>json<|message|>{"query":"9"}<|call|>';
    expect(parseStep({ response: call }, tools).toolCalls).toEqual([
      { id: 'call_1', name: 'list_classes', arguments: { query: '9' } },
    ]);
    expect(
      cleanText(
        '<|channel|>analysis<|message|>Think.<|end|><|start|>assistant<|channel|>final<|message|>Here it is.<|return|>',
      ),
    ).toBe('Here it is.');
  });

  it('unknown tool names in any shape are dropped', () => {
    expect(
      parseStep(
        { output: [{ type: 'function_call', call_id: 'c', name: 'rm_rf', arguments: '{}' }] },
        tools,
      ).toolCalls,
    ).toEqual([]);
    expect(taggedCalls('<tool_call>{"name":"drop_db","arguments":{}}</tool_call>', known)).toEqual(
      [],
    );
  });
});

describe('request shapes', () => {
  const turns: WireTurn[] = [
    { role: 'system', content: 'You are the School Agent.' },
    { role: 'user', content: 'How many students in 9 B?' },
    {
      role: 'assistant',
      content: '[{"name":"list_classes","arguments":{}}]',
      toolCalls: [{ id: 'call_a', name: 'list_classes', arguments: {} }],
    },
    { role: 'tool', toolCallId: 'call_a', content: '<tool_result>…</tool_result>' },
    { role: 'tool', toolCallId: 'call_missing', content: 'orphan' },
  ];

  it('Responses input: instructions, function_call and function_call_output items', () => {
    expect(toResponsesInput(turns)).toEqual({
      instructions: 'You are the School Agent.',
      input: [
        { role: 'user', content: 'How many students in 9 B?' },
        { type: 'function_call', call_id: 'call_a', name: 'list_classes', arguments: '{}' },
        { type: 'function_call_output', call_id: 'call_a', output: '<tool_result>…</tool_result>' },
        { role: 'user', content: 'orphan' },
      ],
    });
    const body = stepBody('responses', turns, tools, 500) as Record<string, unknown>;
    expect(body.tools).toEqual([
      expect.objectContaining({ type: 'function', name: 'list_classes' }),
      expect.objectContaining({ type: 'function', name: 'list_chapters' }),
    ]);
    expect(body).toMatchObject({ max_output_tokens: 500, reasoning: { effort: 'low' } });
    expect(body).not.toHaveProperty('messages');
  });

  it('chat input: messages and nested function tools, as before', () => {
    const body = stepBody('chat', turns, tools, 500) as Record<string, unknown>;
    expect(body).toMatchObject({ max_tokens: 500, temperature: 0.2 });
    expect((body.tools as unknown[])[0]).toMatchObject({ function: { name: 'list_classes' } });
    expect((body.messages as unknown[])[3]).toEqual({
      role: 'tool',
      tool_call_id: 'call_a',
      content: '<tool_result>…</tool_result>',
    });
    expect(stepBody('chat', turns, [], 10)).not.toHaveProperty('tools');
  });

  it('catalog: gpt-oss call tools over Responses and do not stream the chat', () => {
    for (const id of ['@cf/openai/gpt-oss-120b', '@cf/openai/gpt-oss-20b']) {
      expect(TOOL_MODELS.has(id)).toBe(true);
      expect(STREAM_MODELS.has(id)).toBe(false);
      expect(apiOf(id)).toBe('responses');
    }
    expect(STREAM_MODELS.has('@cf/meta/llama-4-scout-17b-16e-instruct')).toBe(true);
    expect(STREAM_MODELS.has('demo')).toBe(false);
  });
});
