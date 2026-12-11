import { describe, expect, it } from 'vitest';
import { ImportRow, normaliseStem, optionsKey, stemHash } from './content-tools';

describe('stem hashes', () => {
  it('ignore case, spacing, punctuation, HTML and LaTeX formatting', () => {
    expect(normaliseStem('What is  the <b>molar</b> mass, $18\\,\\text{g}$?')).toBe(
      'whatisthemolarmass18g',
    );
    expect(stemHash('What is a lens?')).toBe(stemHash('what IS a  lens'));
    expect(stemHash('What is a lens?')).not.toBe(stemHash('What is a mirror?'));
    expect(stemHash('x')).toMatch(/^[0-9a-f]{14}$/);
  });

  it('compare options in order', () => {
    expect(optionsKey(['A b', 'c'])).toBe(optionsKey(['a  B', 'C.']));
    expect(optionsKey(['a', 'b'])).not.toBe(optionsKey(['b', 'a']));
  });
});

describe('import rows', () => {
  const row = { chapterId: 'c1', questionText: 'Q?', options: ['1', '2'], correctIndex: 1 };
  it('need an answer that is one of the options', () => {
    expect(ImportRow.safeParse(row).success).toBe(true);
    expect(ImportRow.safeParse({ ...row, correctIndex: 2 }).success).toBe(false);
    expect(ImportRow.safeParse({ ...row, figureUrl: 'http://x.test/a.png' }).success).toBe(false);
  });
});
