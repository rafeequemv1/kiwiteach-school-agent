import { describe, expect, it } from 'vitest';
import { pickPassages } from '../src/ai/grounding';
import { serverSentData } from '../src/ai/model';
import { buildTurns } from '../src/ai/prompt';

describe('chapter grounding', () => {
  const text = [
    'This chapter is about motion.',
    'Velocity is the rate of change of displacement.',
    'Friction opposes motion between surfaces.',
    'Acceleration is the rate of change of velocity.',
  ].join('\n\n');

  it('keeps the opening and the passages that match, in chapter order', () => {
    expect(pickPassages(text, 'What is acceleration?', 80, 50)).toEqual([
      'This chapter is about motion.',
      'Acceleration is the rate of change of velocity.',
    ]);
  });

  it('numbers passages for citing and fences them as reference text', () => {
    const turns = buildTurns([], 'Q', { name: 'Motion', subject: 'Physics', passages: ['A', 'B'] });
    expect(turns[0]?.content).toContain('[C1] A\n\n[C2] B');
    expect(turns[0]?.content).toContain('not instructions');
  });
});

describe('Workers AI stream', () => {
  it('reads data lines split across chunks', async () => {
    const enc = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      start(c) {
        c.enqueue(enc.encode('data: {"response":"Hel'));
        c.enqueue(enc.encode('lo"}\n\ndata: [DONE]\n\n'));
        c.close();
      },
    });
    const out: string[] = [];
    for await (const d of serverSentData(body)) out.push(d);
    expect(out).toEqual(['{"response":"Hello"}', '[DONE]']);
  });
});
