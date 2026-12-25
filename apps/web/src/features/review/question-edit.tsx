import { type BankQuestion, DIFFICULTIES, isWideKind, ONE_OPTION_KINDS } from '@kiwiteach/shared';
import { type FormEvent, useState } from 'react';
import { t } from '../../i18n';
import { Button, QuietButton } from '../../ui';
import { ChapterSelect } from '../admin/question-table/chapter-select';
import { FigureEditor } from '../admin/question-table/figure-editor';
import { AiSuggest } from './ai-suggest';
import { failureText } from './errors';
import {
  correctionOf,
  QuestionFields,
  questionDraftOf,
  questionDraftValid,
} from './question-fields';
import { useAdminEditQuestion } from './use-question-edit';

type Difficulty = (typeof DIFFICULTIES)[number];
type Style = (typeof ONE_OPTION_KINDS)[number];

/** An operator correcting a bank question. */
export function QuestionEdit({
  question,
  onClose,
}: {
  question: BankQuestion;
  onClose: () => void;
}) {
  const [fields, setFields] = useState(() => questionDraftOf(question));
  const [difficulty, setDifficulty] = useState(question.difficulty ?? '');
  const [topic, setTopic] = useState(question.topicTag ?? '');
  const [kind, setKind] = useState<Style | ''>(
    ONE_OPTION_KINDS.find((k) => k === question.kind) ?? '',
  );
  const [chapterId, setChapterId] = useState('');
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
          ...(topic.trim() !== (question.topicTag ?? '') && { topicTag: topic.trim() }),
          ...(kind && kind !== question.kind && { questionType: kind }),
          ...(chapterId && chapterId !== question.chapterId && { chapterId }),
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
      <AiSuggest
        questionId={question.id}
        onUse={(s) => {
          if (s.explanation) setFields((f) => ({ ...f, explanation: s.explanation ?? '' }));
          if (s.difficulty) setDifficulty(s.difficulty);
          if (s.topic) setTopic(s.topic);
        }}
      />
      <label className="flex items-center gap-2 font-medium text-kiwi-muted text-xs">
        {t('content.topic')}
        <input
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          className="min-w-0 flex-1 rounded-lg border border-kiwi-border bg-kiwi-surface px-3 py-1 text-kiwi-text text-sm"
        />
      </label>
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
      <label className="flex items-center gap-2 font-medium text-kiwi-muted text-xs">
        {t('qtable.questionType')}
        <select
          value={kind}
          disabled={isWideKind(question.kind)}
          onChange={(e) => setKind(e.target.value as Style | '')}
          className="rounded-lg border border-kiwi-border bg-kiwi-surface px-3 py-1 text-kiwi-text text-sm"
        >
          {!ONE_OPTION_KINDS.some((k) => k === question.kind) && (
            <option value="">{t(`bank.kind.${question.kind}`)}</option>
          )}
          {ONE_OPTION_KINDS.map((k) => (
            <option key={k} value={k}>
              {t(`bank.kind.${k}`)}
            </option>
          ))}
        </select>
      </label>
      <div className="grid gap-1 font-medium text-kiwi-muted text-xs">
        {t('qtable.moveTo')}
        <ChapterSelect initialCollection={null} value={chapterId} onChange={setChapterId} />
      </div>
      <FigureEditor questionId={question.id} figureUrl={question.figureUrl} />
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
