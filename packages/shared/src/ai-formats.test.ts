import { describe, expect, it } from 'vitest';
import { askedFormat, leadingFormat } from './ai-formats';

describe('askedFormat (Auto intent)', () => {
  it('finds each skill from the words a teacher uses', () => {
    const cases: [string, ReturnType<typeof askedFormat>][] = [
      ['Make 12 flash cards on osmosis', 'flashcards'],
      ['flashcards for binomial nomenclature', 'flashcards'],
      ['Revision cards on the French Revolution', 'flashcards'],
      ['A flash card deck on cells', 'flashcards'],
      ['Give me a 40 minute lesson plan on photosynthesis', 'lessonplan'],
      ['teaching plan for fractions, class 6', 'lessonplan'],
      ['Make a descriptive paper on thermodynamics', 'descriptive'],
      ['subjective test for class 10 light', 'descriptive'],
      ['8 short answer questions on acids', 'descriptive'],
      ['long-answer exam for Plus 2 Physics', 'descriptive'],
      ['What is on my test calendar this week?', 'calendar'],
      ['Schedule the optics test for Friday', 'calendar'],
      ['What exams are scheduled this week?', 'calendar'],
      ['Make a PPT on photosynthesis', 'slides'],
      ['draw a mind map of the living world', 'mindmap'],
      ['Explain photosynthesis simply', null],
      ['Write 5 MCQs on osmosis', null],
      ['Plan a 40-minute lesson on photosynthesis', null],
    ];
    for (const [q, want] of cases) expect(askedFormat(q), q).toBe(want);
  });
});

describe('leadingFormat', () => {
  it('reads a skill typed in full and leaves other @ words alone', () => {
    expect(leadingFormat('@flashcards Living World')).toEqual({
      format: 'flashcards',
      rest: 'Living World',
    });
    expect(leadingFormat('@lessonplan atoms').format).toBe('lessonplan');
    expect(leadingFormat('@descriptive optics').format).toBe('descriptive');
    expect(leadingFormat('@calendar this week').format).toBe('calendar');
    expect(leadingFormat('@Slides atoms').format).toBe('slides');
    expect(leadingFormat('@ravi how are you')).toEqual({ format: null, rest: '@ravi how are you' });
  });
});
