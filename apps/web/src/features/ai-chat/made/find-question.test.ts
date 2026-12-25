import { describe, expect, it } from 'vitest';
import { findQuestion } from './find-question';

const q = (id: string, questionText: string, options: string[] = []) => ({
  id,
  questionText,
  options,
});
const paper = [q('a', 'A block slides'), q('b', 'Lens', ['Focal length']), q('c', 'Two BLOCKS')];

describe('findQuestion', () => {
  it('goes to a question by its number', () => {
    expect(findQuestion(paper, '2')).toBe('b');
    expect(findQuestion(paper, 'Q3.')).toBe('c');
    expect(findQuestion(paper, '9')).toBeNull();
  });
  it('finds words in the text and options, then the next match, then the first again', () => {
    expect(findQuestion(paper, 'focal')).toBe('b');
    expect(findQuestion(paper, 'block')).toBe('a');
    expect(findQuestion(paper, 'block', 'a')).toBe('c');
    expect(findQuestion(paper, 'block', 'c')).toBe('a');
  });
  it('finds nothing for an empty search or unknown words', () => {
    expect(findQuestion(paper, '  ')).toBeNull();
    expect(findQuestion(paper, 'enzyme')).toBeNull();
  });
});
