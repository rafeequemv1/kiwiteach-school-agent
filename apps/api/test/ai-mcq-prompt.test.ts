import { describe, expect, it } from 'vitest';
import { STEP_TOKENS } from '../src/ai/agent-loop';
import { MAX_ANSWER_TOKENS } from '../src/ai/answer';
import { buildTurns } from '../src/ai/prompt';

/** The MCQ paper the assistant writes itself when the question bank cannot be used. */
describe('MCQ paper format', () => {
  const system = (format: 'answer' | 'descriptive', agentNow: string | null) =>
    buildTurns([], 'create a sample mcq question paper', null, undefined, format, {
      agentNow,
    })[0]?.content ?? '';

  it('the agent writes the mcqpaper format when the bank cannot be used, bank first otherwise', () => {
    const text = system('answer', '2026-12-12 10:00 (Sat)');
    expect(text).toContain('create_class_test');
    expect(text).toContain('Format: MCQ paper.');
    expect(text).toContain('language "mcqpaper"');
    expect(text).toContain('Never write an MCQ paper as free Markdown');
    expect(text).toMatch(/no question bank/);
  });

  it('plain answers and drawn formats do not carry it', () => {
    expect(system('answer', null)).not.toContain('Format: MCQ paper.');
    expect(system('descriptive', '2026-12-12 10:00 (Sat)')).not.toContain('Format: MCQ paper.');
  });

  it('a 20-question paper fits one answer', () => {
    // About 90 tokens a question with LaTeX, plus the header.
    expect(STEP_TOKENS).toBeGreaterThanOrEqual(20 * 90 + 300);
    expect(MAX_ANSWER_TOKENS).toBeGreaterThanOrEqual(20 * 90 + 300);
  });
});
