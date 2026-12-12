import { describe, expect, it } from 'vitest';
import {
  findMcqPaper,
  latestMcqPaper,
  looksLikeMcqPaper,
  parseMcqPaper,
  questionCount,
} from './mcq-parse';

/** The answer a model wrote live (free Markdown, cut off in question 5). */
const LIVE = [
  'Here is a sample MCQ question paper on light.',
  '',
  '## Sample MCQ Question Paper: Light – Reflection and Refraction',
  '**Class: 10 | Subject: Science | Time: 30 minutes | Max Marks: 10**',
  '',
  '### Instructions:',
  '* All questions are compulsory.',
  '* Each question carries 1 mark.',
  '',
  '### Section A: MCQs (10 questions)',
  '',
  '1. Which mirror is used as a rear-view mirror in vehicles?',
  '(A) Plane mirror',
  '(B) Convex mirror',
  '(C) Concave mirror',
  '(D) Cylindrical mirror',
  '',
  '2. The focal length of a spherical mirror of radius of curvature $R$ is:',
  '(A) $f = 2R$',
  '(B) $f = R$',
  '(C) $f = \\frac{R}{2}$',
  '(D) $f = \\frac{R}{4}$',
  '',
  '3. The SI unit of the power of a lens is:',
  '(A) Watt',
  '(B) Dioptre',
  '(C) Metre',
  '(D) Joule',
  '',
  '4. Light travels fastest in:',
  '(A) Water',
  '(B) Glass',
  '(C) Vacuum',
  '(D) Diamond',
  '',
  '5. The refractive index of water is $1.33$. The speed of light in water is about:',
  '(A) $2.25 \\times 10^8$ m/s',
  '(B) $3 \\times 10^8$ m/s',
].join('\n');

describe('MCQ papers the assistant wrote', () => {
  it('reads the live Markdown paper and leaves out the cut-off last question', () => {
    const paper = parseMcqPaper(LIVE);
    expect(paper.title).toBe('Sample MCQ Question Paper: Light – Reflection and Refraction');
    expect(paper).toMatchObject({
      className: '10',
      subject: 'Science',
      time: '30 minutes',
      marks: '10',
      cut: 1,
    });
    expect(paper.instructions).toEqual([
      'All questions are compulsory.',
      'Each question carries 1 mark.',
    ]);
    expect(paper.sections).toHaveLength(1);
    expect(paper.sections[0]?.title).toBe('Section A: MCQs (10 questions)');
    expect(questionCount(paper)).toBe(4);
    const [q1, q2] = paper.sections[0]?.questions ?? [];
    expect(q1).toMatchObject({
      n: 1,
      text: 'Which mirror is used as a rear-view mirror in vehicles?',
      options: ['Plane mirror', 'Convex mirror', 'Concave mirror', 'Cylindrical mirror'],
      answer: null,
    });
    expect(q2?.options[2]).toBe('$f = \\frac{R}{2}$');
  });

  it('finds the paper in an unfenced answer, keeping the opening sentence out', () => {
    const found = findMcqPaper(
      `${LIVE}\n\nLet me know if you want more.`.replace('(B) $3', '(B) $3'),
    );
    expect(found?.before).toBe('Here is a sample MCQ question paper on light.');
    expect(found?.source.startsWith('## Sample MCQ Question Paper')).toBe(true);
    expect(found?.after).toBe('Let me know if you want more.');
    expect(looksLikeMcqPaper(LIVE)).toBe(true);
  });

  it('reads the mcqpaper line format with answers and explanations', () => {
    const source = [
      '# Acids, bases and salts',
      'Class: 10 | Subject: Chemistry | Time: 20 min | Marks: 3',
      'Instructions: Choose the correct option.',
      '## Section A: Multiple choice questions',
      '1. The pH of pure water is',
      'A) 0',
      'B) 7',
      'C) 14',
      'D) 1',
      'Answer: B',
      '2. Baking soda is',
      'A) $\\ce{NaHCO3}$',
      'B) $\\ce{Na2CO3}$',
      'C) $\\ce{NaCl}$',
      'D) $\\ce{NaOH}$',
      'Answer: (A) — sodium hydrogen carbonate',
      '3. Which turns blue litmus red?',
      'a) Acid',
      'b) Base',
      'c) Salt',
      'd) Water',
      'Ans. a',
    ].join('\n');
    const paper = parseMcqPaper(source);
    expect(paper).toMatchObject({ title: 'Acids, bases and salts', time: '20 min', marks: '3' });
    expect(paper.instructions).toEqual(['Choose the correct option.']);
    const qs = paper.sections[0]?.questions ?? [];
    expect(qs.map((q) => q.answer)).toEqual([1, 0, 0]);
    expect(qs[1]?.explanation).toBe('sodium hydrogen carbonate');
    expect(paper.cut).toBe(0);
  });

  it('takes an answer key at the end and options on one line', () => {
    const source = [
      'Quiz: Motion',
      'Q1. Speed is a',
      '(A) vector (B) scalar (C) tensor (D) none',
      'Q2. The unit of acceleration is',
      '(A) m/s (B) m/s² (C) m (D) s',
      'Q3. Distance-time graph slope gives',
      '(A) speed (B) acceleration (C) force (D) mass',
      '',
      '**Answer Key**',
      '1. (B) 2. (B) 3. (A)',
    ].join('\n');
    const paper = parseMcqPaper(source);
    const qs = paper.sections.flatMap((s) => s.questions);
    expect(qs).toHaveLength(3);
    expect(qs[0]?.options).toEqual(['vector', 'scalar', 'tensor', 'none']);
    expect(qs.map((q) => q.answer)).toEqual([1, 1, 0]);
  });

  it('a fenced mcqpaper block, and ordinary answers are left alone', () => {
    const fenced = 'Here it is.\n\n```mcqpaper\n# T\n1. Q\nA) a\nB) b\nC) c\nD) d\n```';
    expect(findMcqPaper(fenced)).toMatchObject({ before: 'Here it is.', after: '' });
    expect(
      findMcqPaper('1. Explain osmosis.\n2. Define diffusion.\n3. What is a cell?'),
    ).toBeNull();
    expect(findMcqPaper('A single MCQ:\n1. Q\n(A) a\n(B) b\n(C) c\n(D) d\nAnswer: A')).toBeNull();
    expect(latestMcqPaper(['hello', LIVE, 'thanks'])).toContain('Sample MCQ');
  });
});
