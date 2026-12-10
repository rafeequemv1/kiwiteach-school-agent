/** Question bank audience: repeater (elite NEET) vs regular (+1/+2 school NCERT). */
export type QuestionBankStudentBatch = 'repeater' | 'regular';

/** Test creator / bank browse filter — includes both batches. */
export type QuestionBankStudentBatchFilter = 'all' | QuestionBankStudentBatch;

export const DEFAULT_QUESTION_BANK_STUDENT_BATCH: QuestionBankStudentBatch = 'repeater';

export const DEFAULT_QUESTION_BANK_STUDENT_BATCH_FILTER: QuestionBankStudentBatchFilter = 'all';

export const STUDENT_BATCH_LABELS: Record<QuestionBankStudentBatch, string> = {
  repeater: 'Repeaters batch',
  regular: 'Regular batch (+1/+2)',
};

export const STUDENT_BATCH_FILTER_LABELS: Record<QuestionBankStudentBatchFilter, string> = {
  all: 'All',
  repeater: 'Repeaters',
  regular: '+1 / +2',
};

export function normalizeQuestionBankStudentBatch(
  value: string | null | undefined,
): QuestionBankStudentBatch {
  const v = String(value || '')
    .trim()
    .toLowerCase();
  if (v === 'regular' || v === 'plus12' || v === 'plus-12' || v === 'school') return 'regular';
  return 'repeater';
}

export function isRegularStudentBatch(batch: QuestionBankStudentBatch): boolean {
  return batch === 'regular';
}

export function normalizeQuestionBankStudentBatchFilter(
  value: string | null | undefined,
): QuestionBankStudentBatchFilter {
  const v = String(value || '')
    .trim()
    .toLowerCase();
  if (v === 'all' || v === '') return 'all';
  return normalizeQuestionBankStudentBatch(v);
}

export function studentBatchFilterIsActive(
  filter: QuestionBankStudentBatchFilter,
): filter is QuestionBankStudentBatch {
  return filter !== 'all';
}
