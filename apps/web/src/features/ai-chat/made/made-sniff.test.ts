import { describe, expect, it } from 'vitest';
import { latestMade, madeIn, madeKindOfBlock } from './made-kinds';

// The live answer: a descriptive paper in a fence with no language, cut off before its closing fence.
const LIVE = `Here's a sample test paper for Class 10 Science, Light – Reflection and Refraction:

\`\`\`
# Light – Reflection and Refraction Test Paper
Class: 10 | Subject: Science | Time: 60 min
## Section A: Short answer questions
1. [2] What is the difference between a real image and a virtual image?
Answer: Definition of real and virtual images (1); examples (1)
2. [2] What is the law of reflection of light? State the laws.
Answer: Statement of laws (1); diagram (1)
## Section B: Long answer questions
9. [5] Explain the formation of a rainbow.
Answer: Explanation of formation (2); diagram (2); role of water droplets (1)`;

describe('blocks without a language', () => {
  it('reads the live unlabelled descriptive paper', () => {
    expect(madeIn(LIVE)).toBe('descriptive');
    expect(latestMade([LIVE]).descriptive).toContain('[5] Explain the formation');
  });
  it('reads lesson plans, flash cards and slides by shape', () => {
    expect(madeKindOfBlock('', '# L\n## Objectives\n- a\n## Activities\n- 5 min | x | y')).toBe(
      'lessonplan',
    );
    expect(madeKindOfBlock('text', 'Q: a\nA: b\n\nQ: c\nA: d')).toBe('flashcards');
    expect(madeKindOfBlock('md', '# A\n- x\n---\n# B\n- y\n---\n# C\n- z')).toBe('slides');
  });
  it('leaves real code and plain blocks alone', () => {
    expect(madeKindOfBlock('python', 'Q: a\nA: b\nQ: c\nA: d')).toBeNull();
    expect(madeKindOfBlock('', 'npm install\nnpm test')).toBeNull();
  });
});
