import { describe, expect, it } from 'vitest';
import { promisesTool } from '../src/ai/agent-loop';
import { skillKind } from '../src/ai/intent';

describe('installed skills open the matching panel', () => {
  it('maps the starter skills', () => {
    expect(skillKind({ name: 'Lesson plan', instructions: 'x' })).toBe('lessonplan');
    expect(skillKind({ name: 'CBSE question paper', instructions: 'x' })).toBe('descriptive');
    expect(skillKind({ name: 'Worksheet', instructions: 'x' })).toBe('descriptive');
    expect(
      skillKind({
        name: 'Explain simply',
        instructions: 'Everyday examples. End with three quick check questions and their answers.',
      }),
    ).toBeNull();
  });
  it('sends MCQ skills to the agent and reads other formats', () => {
    expect(skillKind({ name: 'NEET MCQ test', instructions: 'x' })).toBe('mcq');
    expect(skillKind({ name: 'Revision', instructions: 'Make flash cards' })).toBe('flashcards');
    expect(skillKind({ name: 'Class slides', instructions: 'x' })).toBe('slides');
    expect(skillKind({ name: 'Chapter mind map', instructions: 'x' })).toBe('mindmap');
  });
});

describe('an answer that only promises a tool', () => {
  it('is caught', () => {
    expect(
      promisesTool("I'll use the list_chapters tool to find chapters. Let's get started!"),
    ).toBe(true);
    expect(promisesTool('Let me create the test for you.')).toBe(true);
  });
  it('a real answer is not', () => {
    expect(promisesTool('Check the card and press Approve. Let me know if you want changes.')).toBe(
      false,
    );
    expect(promisesTool('Your class test has 20 questions from 6 chapters.')).toBe(false);
  });
});
