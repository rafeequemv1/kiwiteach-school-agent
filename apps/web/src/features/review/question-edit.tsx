import { type BankQuestion, DIFFICULTIES } from '@kiwiteach/shared';
import { type FormEvent, useState } from 'react';
import { t } from '../../i18n';
import { Button, QuietButton } from '../../ui';
import { failureText } from './errors';
import {
  correctionOf,
  QuestionFields,
  questionDraftOf,
  questionDraftValid,
} from './question-fields';
import { useAdminEditQuestion } from './use-review-admin';

type Difficulty = (typeof DIFFICULTIES)[number];

/** An operator correcting a bank question. The review itself stays as the reviewer left it. */
export function QuestionEdit({
  question,
  onClose,
}: {
  question: BankQuestion;
  onClose: () => void;
}) {
  const [fields, setFields] = useState(() => questionDraftOf(question));
  const [difficulty, setDifficulty] = useState(question.difficulty ?? '');
  const edit = useAdminEditQuestion();

  function save(e: FormEvent) {
    e.preventDefault();
    const changed = difficulty && difficulty !== question.difficulty;
    edit.mutate(
      {
        questionId: question.id,
        body: {
          ...correctionOf(question, fields),
          ...(changed && { difficulty: difficulty as Difficulty }),
        },
      },
      { onSuccess: onClose },
    );
  }

  return (
    <form
      onSubmit={save}
      aria-label={t('admin.editQuestion')}
      className="grid gap-4 rounded-2xl border border-kiwi-border bg-kiwi-surface p-4 sm:p-5"
    >
      <QuestionFields question={question} draft={fields} onChange={setFields} />
      <label className="flex items-center gap-2 font-medium text-kiwi-muted text-xs">
        {t('review.difficulty')}
        <select
          value={difficulty}
          onChange={(e) => setDifficulty(e.target.value)}
          className="rounded-lg border border-kiwi-border bg-kiwi-surface px-3 py-1 text-kiwi-text text-sm"
        >
          {!question.difficulty && <option value="">—</option>}
          {DIFFICULTIES.map((d) => (
            <option key={d}>{d}</option>
          ))}
        </select>
      </label>
      <div className="flex flex-wrap items-center justify-end gap-3">
        {edit.error && (
          <p role="alert" className="mr-auto text-rose-600 text-sm">
            {failureText(edit.error)}
          </p>
        )}
        <QuietButton type="button" onClick={onClose}>
          {t('review.cancel')}
        </QuietButton>
        <Button type="submit" disabled={edit.isPending || !questionDraftValid(question, fields)}>
          {edit.isPending ? t('review.saving') : t('review.save')}
        </Button>
      </div>
    </form>
  );
}
