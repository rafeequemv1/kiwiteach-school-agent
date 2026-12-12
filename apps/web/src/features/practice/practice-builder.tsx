import {
  DIFFICULTIES,
  PRACTICE_MAX_CHAPTERS,
  PRACTICE_MAX_QUESTIONS,
  PRACTICE_MIN_QUESTIONS,
  type PracticeChapter,
  type PracticeFeedback,
} from '@kiwiteach/shared';
import { Sparkles } from 'lucide-react';
import { type FormEvent, useMemo, useState } from 'react';
import { t } from '../../i18n';
import { Button, CenteredMessage } from '../../ui';
import { SELECT } from '../question-bank/chapter-picker';
import { failureText } from '../review/errors';
import { usePracticeChapters, usePracticeHistory, useStartPractice } from './use-practice';

const LABEL = 'grid gap-1.5 text-sm font-medium';
const NONE = '—';
const keyOf = (v: string | null) => v ?? NONE;

/** Class → subject → chapters, then difficulty, how many and when to see answers. */
export function PracticeBuilder({
  schoolId,
  onStarted,
}: {
  schoolId: string;
  onStarted: (practiceId: string) => void;
}) {
  const chapters = usePracticeChapters(schoolId);
  const history = usePracticeHistory(schoolId);
  const start = useStartPractice(schoolId);
  const [klass, setKlass] = useState('');
  const [subject, setSubject] = useState('');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [difficulty, setDifficulty] = useState<'' | (typeof DIFFICULTIES)[number]>('');
  const [count, setCount] = useState(10);
  const [feedback, setFeedback] = useState<PracticeFeedback>('instant');

  const all = chapters.data?.chapters ?? [];
  const classes = useMemo(() => [...new Set(all.map((c) => keyOf(c.className)))], [all]);
  const inClass = all.filter((c) => keyOf(c.className) === klass);
  const subjects = [...new Set(inClass.map((c) => keyOf(c.subjectName)))];
  const shown: PracticeChapter[] = inClass.filter((c) => keyOf(c.subjectName) === subject);

  if (chapters.isPending) return <CenteredMessage>{t('common.loading')}</CenteredMessage>;
  if (chapters.isError) return <p role="alert">{failureText(chapters.error)}</p>;
  if (all.length === 0) {
    return (
      <p className="rounded-2xl border border-kiwi-border border-dashed p-6 text-sm">
        {t('practice.noChapters')}
      </p>
    );
  }

  function toggle(id: string) {
    setPicked((prev) => {
      const next = new Set(prev);
      if (!next.delete(id) && next.size < PRACTICE_MAX_CHAPTERS) next.add(id);
      return next;
    });
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    start.mutate(
      {
        chapterIds: [...picked],
        count,
        feedback,
        ...(difficulty ? { difficulty } : {}),
      },
      { onSuccess: (data) => onStarted(data.practice.id) },
    );
  }

  const left = history.data?.left;
  return (
    <form
      onSubmit={submit}
      className="grid gap-4 rounded-2xl border border-kiwi-border bg-kiwi-surface p-4 sm:p-5"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={LABEL}>
          {t('practice.class')}
          <select
            className={`${SELECT} h-10 w-full`}
            value={klass}
            onChange={(e) => {
              setKlass(e.target.value);
              setSubject('');
              setPicked(new Set());
            }}
          >
            <option value="">{t('practice.pickClass')}</option>
            {classes.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label className={LABEL}>
          {t('practice.subject')}
          <select
            className={`${SELECT} h-10 w-full`}
            value={subject}
            disabled={!klass}
            onChange={(e) => {
              setSubject(e.target.value);
              setPicked(new Set());
            }}
          >
            <option value="">{t('practice.pickSubject')}</option>
            {subjects.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
      </div>
      {shown.length > 0 && (
        <fieldset className="grid gap-2">
          <legend className="mb-1 font-medium text-sm">
            {t('practice.chapters', { n: picked.size, max: PRACTICE_MAX_CHAPTERS })}
          </legend>
          <div className="grid max-h-72 gap-1 overflow-y-auto rounded-xl border border-kiwi-border p-2 sm:grid-cols-2">
            {shown.map((c) => (
              <label
                key={c.id}
                className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-kiwi-hover"
              >
                <input
                  type="checkbox"
                  className="size-4 accent-brand-600"
                  checked={picked.has(c.id)}
                  onChange={() => toggle(c.id)}
                />
                <span className="min-w-0 truncate">
                  {c.chapterNumber !== null && `${c.chapterNumber}. `}
                  {c.name}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <div className="grid gap-4 sm:grid-cols-3">
        <label className={LABEL}>
          {t('practice.difficulty')}
          <select
            className={`${SELECT} h-10 w-full`}
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as typeof difficulty)}
          >
            <option value="">{t('practice.anyDifficulty')}</option>
            {DIFFICULTIES.map((d) => (
              <option key={d} value={d}>
                {t(`practice.difficulty.${d}`)}
              </option>
            ))}
          </select>
        </label>
        <label className={LABEL}>
          {t('practice.count')}
          <input
            type="number"
            className="h-10 w-full rounded-lg border border-kiwi-border-strong bg-kiwi-surface px-3 text-sm"
            min={PRACTICE_MIN_QUESTIONS}
            max={PRACTICE_MAX_QUESTIONS}
            value={count}
            onChange={(e) => setCount(Number(e.target.value))}
          />
        </label>
        <fieldset className="grid gap-1.5">
          <legend className="mb-1.5 font-medium text-sm">{t('practice.feedback')}</legend>
          {(['instant', 'end'] as const).map((mode) => (
            <label key={mode} className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="feedback"
                className="size-4 accent-brand-600"
                checked={feedback === mode}
                onChange={() => setFeedback(mode)}
              />
              {t(`practice.feedback.${mode}`)}
            </label>
          ))}
        </fieldset>
      </div>
      {start.isError && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(start.error)}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="submit"
          disabled={picked.size === 0 || start.isPending || left === 0}
          className="inline-flex items-center gap-2"
        >
          <Sparkles aria-hidden="true" className="size-4" />
          {t(start.isPending ? 'practice.starting' : 'practice.start')}
        </Button>
        {left !== undefined && (
          <span className="text-kiwi-muted text-xs">{t('practice.left', { n: left })}</span>
        )}
      </div>
    </form>
  );
}
