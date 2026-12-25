import { asksForMcq, type ToolStep } from '@kiwiteach/shared';
import type { StepResult, ToolSpec } from './tool-calls';

/**
 * When a step of the agent loop answers in words but should have called a
 * tool, the message that asks for the call (once per answer).
 */

const CALL_NOW =
  'You described using a tool but did not call it, so nothing happened. Call the tool now, in this reply, with sensible defaults; do not describe it or ask again.';

/** "I'll use the list_chapters tool…", "Let me create the test…", "Let's get started!" with no call. */
export function promisesTool(text: string): boolean {
  return (
    /\b(list_chapters|create_class_test|publish_online_exam|list_class_tests)\b/.test(text) ||
    /\b(I'?ll|I will|let me|I am going to|I'm going to)\s+(now\s+)?(use|call|run|create|make|build|generate|prepare|find|fetch|look up|search)\b/i.test(
      text,
    ) ||
    /\blet'?s get started\b/i.test(text)
  );
}

const BROKEN_CALL =
  'You wrote a tool call as text and it could not be read, so nothing happened. Call the tool again through the tool interface.';

const USE_THE_BANK =
  'You wrote the questions yourself. The school has a question bank with checked questions, answers and figures, and the teacher wants those. Call create_class_test now: for a NEET, JEE Main, JEE Advanced or IISER paper give only exam (and questions or subjects if the teacher said so); otherwise give chapter ids from list_chapters.';

/** Two or more questions with lettered options: a paper written out in the answer. */
const writesQuestions = (text: string) =>
  (text.match(/^\s*[-*]?\s*\(?A[).]\s+\S/gm) ?? []).length >= 2;

/** The teacher wants new questions, not the bank's. */
const WANTS_NEW =
  /\b(your ?self|your own|new questions?|original questions?|from (this|the|my) (file|text|passage|pdf|notes)|not from|without)\b/i;

export function nudgeFor(
  question: string,
  step: StepResult,
  steps: readonly ToolStep[],
  specs: readonly ToolSpec[],
): string | null {
  if (step.brokenCall) return BROKEN_CALL;
  if (steps.length === 0 && promisesTool(step.text)) return CALL_NOW;
  // The bank failed, was empty or was used already: its own questions are the right answer.
  const bankTried = steps.some(
    (s) => !s.ok || s.count === 0 || s.name === 'create_class_test' || s.name.startsWith('draft_'),
  );
  return !bankTried &&
    asksForMcq(question) &&
    !WANTS_NEW.test(question) &&
    writesQuestions(step.text) &&
    specs.some((s) => s.name === 'create_class_test')
    ? USE_THE_BANK
    : null;
}
