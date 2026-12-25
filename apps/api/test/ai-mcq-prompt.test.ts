import { describe, expect, it } from 'vitest';
import { buildTurns } from '../src/ai/prompt';

/** Exam questions come from the question bank only: the assistant is never told to write its own. */
describe('questions come from the bank', () => {
  const system = (agentNow: string | null) =>
    buildTurns([], 'create a sample mcq question paper', null, undefined, 'answer', {
      agentNow,
    })[0]?.content ?? '';

  it('the agent makes papers from the bank and has no format for writing its own', () => {
    const text = system('2026-12-12 10:00 (Sat)');
    expect(text).toContain('create_class_test');
    expect(text).toContain('every question comes from the bank');
    expect(text).not.toContain('mcqpaper');
    expect(text).toMatch(/no question bank/);
  });

  it('a paper is made at once: only other changes wait for Approve', () => {
    expect(system('2026-12-12 10:00 (Sat)')).toContain('The one exception is create_class_test');
  });

  it('plain answers do not write exam questions either', () => {
    expect(system(null)).toContain('Never write multiple-choice or numerical exam questions');
  });
});
