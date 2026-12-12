import { describe, expect, it } from 'vitest';
import { parseStep, writtenCalls } from '../src/ai/tool-calls';

const known = new Set(['list_chapters', 'create_class_test']);
const tools = [...known].map((name) => ({ name })) as never;

describe('tool calls the model writes as text', () => {
  it('reads a Python-style call inside prose and drops the prose', () => {
    const text =
      'First, I need to list the chapters.\n\n[list_chapters(className="Class 11", subject="Physics")]';
    const step = parseStep({ response: text }, tools);
    expect(step.text).toBe('');
    expect(step.toolCalls).toEqual([
      {
        id: 'call_1',
        name: 'list_chapters',
        arguments: { className: 'Class 11', subject: 'Physics' },
      },
    ]);
  });

  it('reads numbers, <function=…> tags and a JSON call on its own line', () => {
    expect(writtenCalls('create_class_test(count=10)', known)[0]?.arguments).toEqual({ count: 10 });
    expect(
      writtenCalls('<function=list_chapters>{"subject":"Biology"}</function>', known)[0],
    ).toMatchObject({ name: 'list_chapters', arguments: { subject: 'Biology' } });
    expect(
      writtenCalls('Sure.\n{"name": "list_chapters", "parameters": {"query": "optics"}}', known)[0],
    ).toMatchObject({ name: 'list_chapters', arguments: { query: 'optics' } });
  });

  it('ignores unknown names and ordinary text', () => {
    expect(writtenCalls('Use print(x) or sum(a=1) in Python.', known)).toEqual([]);
    expect(parseStep({ response: 'Osmosis is the movement of water.' }, tools).text).toBe(
      'Osmosis is the movement of water.',
    );
  });
});
