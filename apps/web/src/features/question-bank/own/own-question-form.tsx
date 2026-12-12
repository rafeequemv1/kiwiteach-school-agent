import { ApiCallError, DIFFICULTIES, type OwnQuestion } from '@kiwiteach/shared';
import { type FormEvent, useState } from 'react';
import { errorMessage, t } from '../../../i18n';
import { Button, QuietButton } from '../../../ui';
import { SELECT } from '../chapter-picker';
import { useSaveOwnQuestion } from './use-own-questions';

const BOX =
  'rounded-lg border border-kiwi-border bg-kiwi-surface px-3 py-2 font-normal text-kiwi-text text-sm';
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

/** Write a new own question, or edit one. Options are one per line, 2 to 6. */
export function OwnQuestionForm({
  schoolId,
  question,
  subjects,
  onDone,
}: {
  schoolId: string;
  question: OwnQuestion | null;
  /** Subject names the school already uses, offered while typing. */
  subjects: string[];
  onDone: () => void;
}) {
  const save = useSaveOwnQuestion(schoolId);
  const [text, setText] = useState(question?.questionText ?? '');
  const [options, setOptions] = useState(question?.options.join('\n') ?? '');
  const [correct, setCorrect] = useState<number | null>(question?.correctIndex ?? 0);
  const [explanation, setExplanation] = useState(question?.explanation ?? '');
  const [difficulty, setDifficulty] = useState(question?.difficulty ?? '');
  const [subject, setSubject] = useState(question?.subjectName ?? '');
  const [chapter, setChapter] = useState(question?.chapterName ?? '');
  const [topic, setTopic] = useState(question?.topicTag ?? '');
  const lines = options
    .split('\n')
    .map((o) => o.trim())
    .filter(Boolean);
  const valid = text.trim().length > 0 && lines.length >= 2 && lines.length <= 6;

  function submit(e: FormEvent) {
    e.preventDefault();
    save.mutate(
      {
        id: question?.id ?? null,
        body: {
          questionText: text,
          options: lines,
          correctIndex: correct !== null && correct < lines.length ? correct : null,
          explanation,
          difficulty: (difficulty || null) as (typeof DIFFICULTIES)[number] | null,
          subjectName: subject,
          chapterName: chapter,
          topicTag: topic,
        },
      },
      { onSuccess: onDone },
    );
  }

  const failure =
    save.error instanceof ApiCallError
      ? (errorMessage(save.error.code) ?? save.error.message)
      : save.error
        ? t('error.generic')
        : null;

  return (
    <form
      onSubmit={submit}
      aria-label={question ? t('own.edit') : t('own.new')}
      className="grid gap-3 rounded-2xl border border-kiwi-border bg-kiwi-surface p-4"
    >
      <label className="grid gap-1 font-medium text-kiwi-muted text-xs">
        {t('review.questionText')}
        <textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} className={BOX} />
      </label>
      <label className="grid gap-1 font-medium text-kiwi-muted text-xs">
        {t('own.optionsHint')}
        <textarea
          rows={Math.max(4, lines.length + 1)}
          value={options}
          onChange={(e) => setOptions(e.target.value)}
          className={BOX}
        />
      </label>
      <div className="flex flex-wrap gap-3">
        <label className="flex items-center gap-2 font-medium text-kiwi-muted text-xs">
          {t('review.correctOption')}
          <select
            value={correct === null ? '' : String(correct)}
            onChange={(e) => setCorrect(e.target.value === '' ? null : Number(e.target.value))}
            className={`${SELECT} w-auto`}
          >
            <option value="">{t('own.noAnswer')}</option>
            {lines.map((_, i) => (
              <option key={LETTERS[i]} value={i}>
                {LETTERS[i]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 font-medium text-kiwi-muted text-xs">
          {t('review.difficulty')}
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
            className={`${SELECT} w-auto`}
          >
            <option value="">—</option>
            {DIFFICULTIES.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="grid gap-1 font-medium text-kiwi-muted text-xs">
          {t('own.subject')}
          <input
            list="own-subjects"
            value={subject}
            maxLength={200}
            onChange={(e) => setSubject(e.target.value)}
            className={BOX}
          />
          <datalist id="own-subjects">
            {subjects.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </label>
        <label className="grid gap-1 font-medium text-kiwi-muted text-xs">
          {t('own.chapter')}
          <input
            value={chapter}
            maxLength={200}
            onChange={(e) => setChapter(e.target.value)}
            className={BOX}
          />
        </label>
        <label className="grid gap-1 font-medium text-kiwi-muted text-xs">
          {t('content.topic')}
          <input
            value={topic}
            maxLength={200}
            onChange={(e) => setTopic(e.target.value)}
            className={BOX}
          />
        </label>
      </div>
      <label className="grid gap-1 font-medium text-kiwi-muted text-xs">
        {t('review.explanation')}
        <textarea
          rows={3}
          value={explanation}
          onChange={(e) => setExplanation(e.target.value)}
          className={BOX}
        />
      </label>
      <div className="flex flex-wrap items-center justify-end gap-3">
        {failure && (
          <p role="alert" className="mr-auto text-rose-600 text-sm">
            {failure}
          </p>
        )}
        <QuietButton type="button" onClick={onDone}>
          {t('review.cancel')}
        </QuietButton>
        <Button type="submit" disabled={!valid || save.isPending}>
          {save.isPending ? t('review.saving') : t('review.save')}
        </Button>
      </div>
    </form>
  );
}
