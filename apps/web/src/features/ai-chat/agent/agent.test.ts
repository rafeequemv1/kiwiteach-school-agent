import { describe, expect, it } from 'vitest';
import { latestMade } from '../made/made-card';
import { askedFormat, leadingFormat } from '../use-conversation';
import { parseToken } from './composer-menu';
import { estimateUsage } from './context-meter';
import { greeting } from './greeting';

describe('the AI chat screen', () => {
  it('greets by the time of day', () => {
    expect(greeting('Asha', 9)).toBe('Morning, Asha');
    expect(greeting('Asha', 14)).toBe('Afternoon, Asha');
    expect(greeting('', 20)).toBe('Evening, there');
  });

  it('reads @slides and @mindmap typed at the start', () => {
    expect(leadingFormat('@mindmap Living World')).toEqual({
      format: 'mindmap',
      rest: 'Living World',
    });
    expect(leadingFormat('@Slides atoms').format).toBe('slides');
    expect(leadingFormat('email me@slides.com')).toEqual({
      format: null,
      rest: 'email me@slides.com',
    });
  });

  it('makes slides or a mind map when asked in plain words', () => {
    expect(askedFormat('Make a PPT on photosynthesis')).toBe('slides');
    expect(askedFormat('create slides for class 9 atoms')).toBe('slides');
    expect(askedFormat('a presentation on the cell')).toBe('slides');
    expect(askedFormat('PowerPoint for chapter 3')).toBe('slides');
    expect(askedFormat('draw a mind map of the living world')).toBe('mindmap');
    expect(askedFormat('mind-map: kinematics')).toBe('mindmap');
    expect(askedFormat('explain photosynthesis')).toBeNull();
    expect(askedFormat('what is a sliding friction')).toBeNull();
  });

  it('reads deck and map blocks written a little differently', () => {
    const made = latestMade(['```Slides\n# A\n```', '```mind-map\n- B\n```']);
    expect(made.slides).toContain('# A');
    expect(made.mindmap).toContain('- B');
  });

  it('finds the newest deck and map for the panel', () => {
    const made = latestMade([
      '```slides\n# One\n```',
      'text\n```mindmap\n- Atoms\n```\n```slides\n# Two\n```',
    ]);
    expect(made.slides).toBe('# Two\n');
    expect(made.mindmap).toBe('- Atoms\n');
    expect(Object.values(latestMade(['no fences'])).every((v) => v === null)).toBe(true);
    expect(latestMade(['```flashcards\nQ: a\nA: b\n```']).flashcards).toBe('Q: a\nA: b\n');
  });

  it('opens the @ and / menus only for a word being typed', () => {
    expect(parseToken('make @sli')).toEqual({ kind: 'at', query: 'sli', start: 5 });
    expect(parseToken('/')).toEqual({ kind: 'slash', query: '', start: 0 });
    expect(parseToken('a/b')).toBeNull();
    expect(parseToken('done @slides ')).toBeNull();
  });

  it('estimates the context used, growing with the chat', () => {
    const empty = estimateUsage({ messages: [], draft: '', personalTokens: 0 });
    const long = estimateUsage({
      messages: [{ content: 'x'.repeat(40_000) }],
      draft: '',
      personalTokens: 100,
    });
    expect(empty.percent).toBeGreaterThan(0);
    expect(long.percent).toBeGreaterThan(empty.percent);
    expect(long.total).toBe(1);
  });
});
