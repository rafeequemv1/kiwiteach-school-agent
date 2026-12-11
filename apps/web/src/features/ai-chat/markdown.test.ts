import { describe, expect, it } from 'vitest';
import { parseBlocks, parseInline } from './markdown';

describe('chat markdown', () => {
  it('reads headings, lists, tables, code and display maths', () => {
    const blocks = parseBlocks(
      [
        '## Plan',
        '1. Recap',
        '2. Demo',
        '',
        '- one',
        '- two',
        '',
        '| Step | Time |',
        '| --- | --- |',
        '| Intro | 5 min |',
        '',
        '```',
        'x = 1',
        '```',
        '$$',
        'E = mc^2',
        '$$',
        'Last line.',
      ].join('\n'),
    );
    expect(blocks.map((b) => b.kind)).toEqual([
      'heading',
      'list',
      'list',
      'table',
      'code',
      'math',
      'paragraph',
    ]);
    expect(blocks[1]).toMatchObject({ ordered: true, items: ['Recap', 'Demo'] });
    expect(blocks[3]).toMatchObject({ header: ['Step', 'Time'], rows: [['Intro', '5 min']] });
    expect(blocks[5]).toMatchObject({ text: 'E = mc^2' });
  });

  it('keeps maths and citations whole, and reads emphasis around them', () => {
    expect(parseInline('**Area** is $a*b$ [C2] and `x*y`')).toEqual([
      { kind: 'strong', children: [{ kind: 'text', text: 'Area' }] },
      { kind: 'text', text: ' is ' },
      { kind: 'math', text: '$a*b$' },
      { kind: 'text', text: ' ' },
      { kind: 'cite', n: 2 },
      { kind: 'text', text: ' and ' },
      { kind: 'code', text: 'x*y' },
    ]);
  });

  it('leaves HTML as text', () => {
    expect(parseInline('<img src=x onerror=alert(1)>')).toEqual([
      { kind: 'text', text: '<img src=x onerror=alert(1)>' },
    ]);
  });
});
