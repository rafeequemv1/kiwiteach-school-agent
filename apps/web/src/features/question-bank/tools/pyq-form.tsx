import { DIFFICULTIES, type PyqQuestion } from '@kiwiteach/shared';
import { type FormEvent, useState } from 'react';
import { t } from '../../../i18n';
import { DARK_BUTTON, LIGHT_BUTTON } from '../../../workspace';
import { failureText } from '../../review/errors';
import { useSavePyq } from './use-content';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const BOX =
  'rounded-md border border-kiwi-border bg-kiwi-surface px-2 py-1.5 font-normal text-kiwi-text text-sm';
const LABEL = 'grid gap-1 font-medium text-kiwi-muted text-xs';

/** Adding or correcting a past-year question (the old PYQ manager's editor). */
export function PyqForm({
  question,
  defaults,
  onClose,
}: {
  question: PyqQuestion | null;
  defaults: { year?: number; subject?: string };
  onClose: () => void;
}) {
  const save = useSavePyq();
  const [f, setF] = useState({
    year: String(question?.year ?? defaults.year ?? new Date().getFullYear()),
    subjectName: question?.subjectName ?? defaults.subject ?? '',
    className: question?.className ?? '',
    chapterName: question?.chapterName ?? '',
    topicTag: question?.topicTag ?? '',
    questionText: question?.questionText ?? '',
    options: (question?.options ?? ['', '', '', '']).join('\n'),
    correctIndex: question?.correctIndex ?? 0,
    explanation: question?.explanation ?? '',
    difficulty: question?.difficulty ?? '',
    sourceExam: question?.sourceExam ?? 'NEET',
    paperCode: question?.paperCode ?? '',
    imageUrl: question?.imageUrl ?? '',
  });
  const set = (patch: Partial<typeof f>) => setF((old) => ({ ...old, ...patch }));
  const options = f.options.split('\n').map((o) => o.trim());
  const valid =
    /^\d{4}$/.test(f.year) &&
    f.subjectName.trim() !== '' &&
    f.questionText.trim() !== '' &&
    options.length >= 2 &&
    options.length <= 6 &&
    options.every(Boolean) &&
    f.correctIndex < options.length;

  function submit(e: FormEvent) {
    e.preventDefault();
    save.mutate(
      {
        id: question?.id ?? null,
        body: {
          ...f,
          year: Number(f.year),
          options,
          difficulty: (f.difficulty || null) as (typeof DIFFICULTIES)[number] | null,
          imageUrl: f.imageUrl.trim() || null,
        },
      },
      { onSuccess: onClose },
    );
  }

  const text = (key: keyof typeof f, label: string, className = '') => (
    <label className={`${LABEL} ${className}`}>
      {label}
      <input
        className={BOX}
        value={String(f[key])}
        onChange={(e) => set({ [key]: e.target.value } as Partial<typeof f>)}
      />
    </label>
  );

  return (
    <form
      onSubmit={submit}
      aria-label={question ? t('pyq.edit') : t('pyq.add')}
      className="grid gap-3 rounded-md border border-kiwi-border bg-kiwi-surface p-3 sm:grid-cols-4"
    >
      {text('year', t('pyq.year'))}
      {text('subjectName', t('pyq.subject'))}
      {text('className', t('pyq.class'))}
      {text('sourceExam', t('pyq.exam'))}
      {text('chapterName', t('pyq.chapter'), 'sm:col-span-2')}
      {text('topicTag', t('pyq.topic'), 'sm:col-span-2')}
      <label className={`${LABEL} sm:col-span-4`}>
        {t('pyq.question')}
        <textarea
          rows={3}
          className={BOX}
          value={f.questionText}
          onChange={(e) => set({ questionText: e.target.value })}
        />
      </label>
      <label className={`${LABEL} sm:col-span-3`}>
        {t('pyq.options')}
        <textarea
          rows={4}
          className={BOX}
          value={f.options}
          onChange={(e) => set({ options: e.target.value })}
        />
      </label>
      <div className="grid content-start gap-3">
        <label className={LABEL}>
          {t('pyq.correct')}
          <select
            className={BOX}
            value={f.correctIndex}
            onChange={(e) => set({ correctIndex: Number(e.target.value) })}
          >
            {options.map((_, i) => (
              <option key={LETTERS[i]} value={i}>
                {LETTERS[i]}
              </option>
            ))}
          </select>
        </label>
        <label className={LABEL}>
          {t('review.difficulty')}
          <select
            className={BOX}
            value={f.difficulty}
            onChange={(e) => set({ difficulty: e.target.value })}
          >
            <option value="">—</option>
            {DIFFICULTIES.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        </label>
      </div>
      <label className={`${LABEL} sm:col-span-4`}>
        {t('pyq.explanation')}
        <textarea
          rows={3}
          className={BOX}
          value={f.explanation}
          onChange={(e) => set({ explanation: e.target.value })}
        />
      </label>
      {text('paperCode', t('pyq.paperCode'))}
      {text('imageUrl', t('pyq.imageUrl'), 'sm:col-span-3')}
      <div className="flex flex-wrap items-center justify-end gap-2 sm:col-span-4">
        {save.error && (
          <p role="alert" className="mr-auto text-rose-600 text-sm">
            {failureText(save.error)}
          </p>
        )}
        <button type="button" className={LIGHT_BUTTON} onClick={onClose}>
          {t('review.cancel')}
        </button>
        <button type="submit" className={DARK_BUTTON} disabled={!valid || save.isPending}>
          {save.isPending ? t('review.saving') : t('review.save')}
        </button>
      </div>
    </form>
  );
}
