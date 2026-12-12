import { describe, expect, it } from 'vitest';
import { matchSkill, mcqAsk, routeFormat } from './ai-formats';

const skills = [
  { id: '1', name: 'CBSE question paper' },
  { id: '2', name: 'Lesson plan' },
  { id: '3', name: 'Worksheet' },
  { id: '4', name: 'Explain simply' },
];

describe('routing a question', () => {
  it('MCQs win over a switched-on format', () => {
    expect(routeFormat('create a sample mcq question paper', 'descriptive')).toBe('answer');
    expect(routeFormat('make a NEET quiz on cells', 'slides')).toBe('answer');
  });
  it('a named format wins; a plain question keeps the switched-on one', () => {
    expect(routeFormat('make a ppt on atoms', 'descriptive')).toBe('slides');
    expect(routeFormat('on light, class 10', 'descriptive')).toBe('descriptive');
    expect(routeFormat('make a question paper on light', 'descriptive')).toBe('descriptive');
  });
  it('reads how strongly MCQs are asked for', () => {
    expect(mcqAsk('create a sample mcq question paper')).toBe('strong');
    expect(mcqAsk('make a question paper on optics')).toBe('weak');
    expect(mcqAsk('subjective question paper on optics')).toBeNull();
    expect(mcqAsk('explain refraction')).toBeNull();
  });
  it('finds the installed skill a question names', () => {
    expect(matchSkill('make a CBSE question paper on light', skills)?.id).toBe('1');
    expect(matchSkill('worksheets on fractions for class 5', skills)?.id).toBe('3');
    expect(matchSkill('a lesson plan for photosynthesis', skills)?.id).toBe('2');
    expect(matchSkill('make a question paper', skills)).toBeNull();
    expect(matchSkill('explain osmosis', skills)).toBeNull();
  });
});
