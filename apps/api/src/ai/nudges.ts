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

const BANK_ONLY =
  'You wrote the questions yourself. Every question must come from the question bank, and it had none for this. Remove your questions: say in one or two sentences what the bank does not have, and offer the nearest chapters, subjects or exams it does have.';

/** The teacher's own file, whose questions the assistant may copy out. */
const OWN_FILE = /\bfrom (this|the|my) (file|text|passage|pdf|notes|photo|image)\b/i;

/** Tools whose answer may show questions: they come from the bank, a test or the teacher's file. */
const SHOWS_QUESTIONS =
  /^(create_class_test|search_questions|get_class_test|edit_class_test|draft_.*|save_questions_as_test)$/;

export function nudgeFor(
  question: string,
  step: StepResult,
  steps: readonly ToolStep[],
  specs: readonly ToolSpec[],
): string | null {
  if (step.brokenCall) return BROKEN_CALL;
  if (steps.length === 0 && promisesTool(step.text)) return CALL_NOW;
  // Exam questions come from the question bank only, never from the model.
  const real = steps.some((s) => s.ok && s.count !== 0 && SHOWS_QUESTIONS.test(s.name));
  if (real || !asksForMcq(question) || OWN_FILE.test(question) || !writesQuestions(step.text)) {
    return null;
  }
  const empty = steps.some((s) => !s.ok || s.count === 0);
  return !empty && specs.some((s) => s.name === 'create_class_test') ? USE_THE_BANK : BANK_ONLY;
}
