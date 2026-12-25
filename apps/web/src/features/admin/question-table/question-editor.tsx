import {
  DIFFICULTIES,
  isWideKind,
  ONE_OPTION_KINDS,
  type QuestionTableRow,
} from '@kiwiteach/shared';
import { type FormEvent, useState } from 'react';
import { Dialog } from '../../../dialog';
import { t } from '../../../i18n';
import { Button, QuietButton } from '../../../ui';
import { SELECT } from '../../question-bank/chapter-picker';
import { AiSuggest } from '../../review/ai-suggest';
import { failureText } from '../../review/errors';
import {
  correctionOf,
  QuestionFields,
  questionDraftOf,
  questionDraftValid,
} from '../../review/question-fields';
import { useAdminEditQuestion } from '../../review/use-question-edit';
import { ChapterSelect } from './chapter-select';
import { FigureEditor } from './figure-editor';
import { useRefreshTable } from './use-question-table';

type Difficulty = (typeof DIFFICULTIES)[number];
type Style = (typeof ONE_OPTION_KINDS)[number];

/**
 * The full question editor: text, options, answer, explanation, difficulty,
 * topic, style, chapter (moving it, or re-attaching one whose chapter is
 * gone), time to solve, and the figure (replace, crop, remove).
 */
export function QuestionEditorDialog({
  row,
  collectionId,
  onClose,
}: {
  row: QuestionTableRow;
  collectionId: string | null;
  onClose: () => void;
}) {
  const question = row.question;
  const [fields, setFields] = useState(() => questionDraftOf(question));
  const [difficulty, setDifficulty] = useState(question.difficulty ?? '');
  const [topic, setTopic] = useState(question.topicTag ?? '');
  const [kind, setKind] = useState<Style | ''>(
    ONE_OPTION_KINDS.find((k) => k === question.kind) ?? '',
  );
  const [chapterId, setChapterId] = useState('');
  const [time, setTime] = useState(row.timeToSolve === null ? '' : String(row.timeToSolve));
  const edit = useAdminEditQuestion();
  const refresh = useRefreshTable();
  const seconds = time.trim() === '' ? null : Number(time);
  const timeValid =
    seconds === null || (Number.isInteger(seconds) && seconds >= 5 && seconds <= 3600);

  function save(e: FormEvent) {
    e.preventDefault();
    edit.mutate(
      {
        questionId: question.id,
        body: {
          ...correctionOf(question, fields),
          ...(difficulty &&
            difficulty !== question.difficulty && { difficulty: difficulty as Difficulty }),
          ...(topic.trim() !== (question.topicTag ?? '') && { topicTag: topic.trim() }),
          ...(kind && kind !== question.kind && { questionType: kind }),
          ...(chapterId && chapterId !== question.chapterId && { chapterId }),
          ...(seconds !== row.timeToSolve && { timeToSolve: seconds }),
        },
      },
      {
        onSuccess: () => {
          void refresh();
          onClose();
        },
      },
    );
  }

  return (
    <Dialog
      label={t('admin.editQuestion')}
      onClose={onClose}
      className="items-start justify-center p-2 sm:p-6"
    >
      <form
        onSubmit={save}
        className="grid max-h-[94dvh] w-full max-w-3xl gap-4 overflow-y-auto rounded-2xl border border-kiwi-border bg-kiwi-surface p-4 text-kiwi-text shadow-raised sm:p-5"
      >
        <h2 className="font-semibold">{t('admin.editQuestion')}</h2>
        <QuestionFields question={question} draft={fields} onChange={setFields} />
        <AiSuggest
          questionId={question.id}
          onUse={(s) => {
            if (s.explanation) setFields((f) => ({ ...f, explanation: s.explanation ?? '' }));
            if (s.difficulty) setDifficulty(s.difficulty);
            if (s.topic) setTopic(s.topic);
          }}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 font-medium text-kiwi-muted text-xs">
            {t('content.topic')}
            <input
              value={topic}
              maxLength={200}
              onChange={(e) => setTopic(e.target.value)}
              className={`${SELECT} w-full text-kiwi-text`}
            />
          </label>
          <label className="grid gap-1 font-medium text-kiwi-muted text-xs">
            {t('review.difficulty')}
            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value)}
              className={`${SELECT} w-full text-kiwi-text`}
            >
              {!question.difficulty && <option value="">—</option>}
              {DIFFICULTIES.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 font-medium text-kiwi-muted text-xs">
            {t('qtable.questionType')}
            <select
              value={kind}
              disabled={isWideKind(question.kind)}
              onChange={(e) => setKind(e.target.value as Style | '')}
              className={`${SELECT} w-full text-kiwi-text`}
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
          <label className="grid gap-1 font-medium text-kiwi-muted text-xs">
            {t('qtable.timeSeconds')}
            <input
              type="number"
              min={5}
              max={3600}
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className={`${SELECT} w-full text-kiwi-text`}
            />
          </label>
        </div>
        <div className="grid gap-1 font-medium text-kiwi-muted text-xs">
          <span>
            {t('qtable.col.chapter')}:{' '}
            <span className="text-kiwi-text">
              {row.orphan
                ? t('qtable.orphanWas', { name: row.storedChapterName ?? '—' })
                : row.chapterName}
            </span>
          </span>
          <ChapterSelect
            initialCollection={collectionId}
            value={chapterId}
            onChange={setChapterId}
          />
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
          <Button
            type="submit"
            disabled={edit.isPending || !timeValid || !questionDraftValid(question, fields)}
          >
            {edit.isPending ? t('review.saving') : t('review.save')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
