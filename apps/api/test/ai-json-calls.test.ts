import { describe, expect, it } from 'vitest';
import { callsInText, jsonBlocks } from '../src/ai/tool-text';

const known = new Set(['create_class_test', 'list_chapters']);

describe('JSON tool calls written after prose', () => {
  it('reads a multi-line JSON list of calls with "parameters" (seen live)', () => {
    const text = `I will make a 20-question test paper from the Laws of Motion chapter.

### Creating Class Test
Please approve the creation of the class test.

[
{
"name": "create_class_test",
"parameters": {
"chapters": [
{
"chapterId": "1654ae6a-3a3b-401b-9bbf-9af82868abe8",
"count": 20
}
],
"mix": { "easy": 30, "medium": 50, "hard": 20 }
}
}
]`;
    const calls = callsInText(text, known);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.name).toBe('create_class_test');
    expect(calls[0]?.arguments).toEqual({
      chapters: [{ chapterId: '1654ae6a-3a3b-401b-9bbf-9af82868abe8', count: 20 }],
      mix: { easy: 30, medium: 50, hard: 20 },
    });
  });

  it('reads a fenced JSON object after prose', () => {
    const text =
      'Looking that up.\n```json\n{"name": "list_chapters", "arguments": {"subject": "Physics"}}\n```';
    expect(callsInText(text, known).map((c) => c.arguments)).toEqual([{ subject: 'Physics' }]);
  });

  it('ignores JSON that names no known tool, and brackets inside strings', () => {
    expect(callsInText('Here is data:\n{"name": "rm_rf", "parameters": {}}', known)).toEqual([]);
    expect(jsonBlocks('x\n{"a": "}{]["}\nmore')).toEqual(['{"a": "}{]["}']);
  });
});
