/**
 * What the model is told when a tool call fails, so it fixes the call (with
 * ids from a list tool) or tells the teacher, instead of guessing again.
 */

const LIST_FIRST: Record<string, string> = {
  chapter_not_found:
    "Those chapter ids are not in this school's question bank. Call list_chapters and use only chapterId values it returned; if it finds nothing, ask the teacher which class, subject and chapter they mean. Never make up ids.",
  test_not_found: 'Call list_class_tests and use only testId values it returned.',
  class_not_found: 'Call list_classes and use only classId values it returned.',
  exam_not_found: 'Call list_online_exams and use only examId values it returned.',
  student_not_found: 'Call list_students and use only studentId values it returned.',
  folder_not_found: 'Call list_test_folders and use only folderId values it returned.',
  question_not_found: 'Use only question ids or numbers a tool returned.',
  invalid_arguments: 'Fix the arguments as the issues say, or ask the teacher for what is missing.',
};

export const REPEAT_REFUSED = {
  error: 'repeated_failure',
  message:
    'This exact call already failed in this answer and was not run again. Do not call it again: tell the teacher in plain words what went wrong and ask what they want to do (for example which class, subject or chapter).',
};

/** The tool result for a failure: the code, a message and, when it helps, what to do next. */
export function failureResult(code: string, message: string, extra: Record<string, unknown> = {}) {
  const hint = LIST_FIRST[code];
  return { error: code, message, ...extra, ...(hint && { next: hint }) };
}

/** A stable key for "the same call": tool name and arguments with sorted keys. */
export function callKey(name: string, args: unknown): string {
  const sort = (v: unknown): unknown =>
    Array.isArray(v)
      ? v.map(sort)
      : v && typeof v === 'object'
        ? Object.fromEntries(
            Object.entries(v as Record<string, unknown>)
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([k, x]) => [k, sort(x)]),
          )
        : v;
  return `${name}:${JSON.stringify(sort(args ?? {}))}`;
}
