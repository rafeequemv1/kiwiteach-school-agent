import { DIFFICULTIES, ImportType, type RefQuestion } from '@kiwiteach/shared';
import { type FormEvent, type ReactNode, useState } from 'react';
import { t } from '../../../i18n';
import { DARK_BUTTON, LIGHT_BUTTON } from '../../../workspace';
import { ChapterField } from './chapter-field';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const BOX =
  'rounded-md border border-kiwi-border bg-kiwi-surface px-2 py-1.5 font-normal text-kiwi-text text-sm';
const LABEL = 'grid gap-1 font-medium text-kiwi-muted text-xs';

export interface RefFields {
  questionText: string;
  options: string[];
  correctIndex: number | null;
  explanation: string;
  difficulty: (typeof DIFFICULTIES)[number] | null;
  type: (typeof ImportType.options)[number];
  topic: string;
  exam: string;
  year: number | null;
  paperCode: string;
  subjectName: string;
  imageUrl: string | null;
  chapterId: string | null;
}

export function fieldsOf(q: RefQuestion): RefFields {
  return {
    questionText: q.questionText,
    options: q.options,
    correctIndex: q.correctIndex,
    explanation: q.explanation ?? '',
    difficulty: q.difficulty,
    type: q.type,
    topic: q.topic ?? '',
    exam: q.exam ?? '',
    year: q.year,
    paperCode: q.paperCode ?? '',
    subjectName: q.subjectName ?? '',
    imageUrl: q.imageUrl,
    chapterId: q.chapterId,
  };
}

/**
 * The reference question editor (the old manager's edit form): text, options,
 * answer and the exam, year and chapter tags. Used for corrections and for a
 * Workers AI draft, which is saved only from here.
 */
export function RefEditor({
  initial,
  kbId,
  heading,
  saving,
  error,
  onSave,
  onCancel,
}: {
  initial: RefFields;
  kbId: string | null;
  heading: ReactNode;
  saving: boolean;
  error: string | null;
  onSave: (fields: RefFields) => void;
  onCancel: () => void;
}) {
  const [f, setF] = useState({
    ...initial,
    options: initial.options.join('\n'),
    year: initial.year === null ? '' : String(initial.year),
    imageUrl: initial.imageUrl ?? '',
  });
  const set = (patch: Partial<typeof f>) => setF((old) => ({ ...old, ...patch }));
  const options = f.options
    .split('\n')
    .map((o) => o.trim())
    .filter(Boolean);
  const valid =
    f.questionText.trim() !== '' &&
    options.length <= 6 &&
    (f.correctIndex === null || f.correctIndex < options.length) &&
    (f.year === '' || /^\d{4}$/.test(f.year)) &&
    (f.imageUrl === '' || /^https:\/\/\S+$/.test(f.imageUrl));

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!valid) return;
    onSave({
      ...f,
      options,
      year: f.year ? Number(f.year) : null,
      imageUrl: f.imageUrl.trim() || null,
    });
  }

  const text = (key: 'topic' | 'exam' | 'year' | 'paperCode' | 'subjectName', label: string) => (
    <label className={LABEL}>
      {label}
      <input className={BOX} value={f[key]} onChange={(e) => set({ [key]: e.target.value })} />
    </label>
  );

  return (
    <form
      onSubmit={submit}
      className="grid gap-3 rounded-md border border-kiwi-border-strong bg-kiwi-surface p-3"
    >
      <div className="font-medium text-sm">{heading}</div>
      <label className={LABEL}>
        {t('refs.question')}
        <textarea
          className={`${BOX} min-h-24`}
          value={f.questionText}
          onChange={(e) => set({ questionText: e.target.value })}
        />
      </label>
      <label className={LABEL}>
        {t('refs.options')}
        <textarea
          className={`${BOX} min-h-24`}
          value={f.options}
          onChange={(e) => set({ options: e.target.value })}
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className={LABEL}>
          {t('refs.answer')}
          <select
            className={BOX}
            value={f.correctIndex ?? ''}
            onChange={(e) =>
              set({ correctIndex: e.target.value === '' ? null : Number(e.target.value) })
            }
          >
            <option value="">{t('refs.noAnswer')}</option>
            {options.map((_, i) => (
              <option key={LETTERS[i]} value={i}>
                {LETTERS[i]}
              </option>
            ))}
          </select>
        </label>
        <label className={LABEL}>
          {t('bank.difficulty')}
          <select
            className={BOX}
            value={f.difficulty ?? ''}
            onChange={(e) => set({ difficulty: (e.target.value || null) as typeof f.difficulty })}
          >
            <option value="">—</option>
            {DIFFICULTIES.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        </label>
        <label className={LABEL}>
          {t('refs.type')}
          <select
            className={BOX}
            value={f.type}
            onChange={(e) => set({ type: e.target.value as typeof f.type })}
          >
            {ImportType.options.map((k) => (
              <option key={k} value={k}>
                {t(`refs.type.${k}`)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className={LABEL}>
        {t('refs.explanation')}
        <textarea
          className={`${BOX} min-h-16`}
          value={f.explanation}
          onChange={(e) => set({ explanation: e.target.value })}
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-5">
        {text('exam', t('refs.exam'))}
        {text('year', t('refs.year'))}
        {text('paperCode', t('refs.paperCode'))}
        {text('subjectName', t('refs.subject'))}
        {text('topic', t('refs.topic'))}
      </div>
      <label className={LABEL}>
        {t('refs.imageUrl')}
        <input
          className={BOX}
          value={f.imageUrl}
          placeholder="https://"
          onChange={(e) => set({ imageUrl: e.target.value })}
        />
      </label>
      <div className="grid gap-1 text-kiwi-muted text-xs">
        {t('refs.chapter')}
        <ChapterField
          kbId={kbId}
          value={f.chapterId ?? ''}
          onChange={(id) => set({ chapterId: id || null })}
          noneLabel={t('refs.noChapter')}
        />
      </div>
      {error && (
        <p role="alert" className="text-rose-600 text-sm">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button type="submit" className={DARK_BUTTON} disabled={!valid || saving}>
          {t('refs.save')}
        </button>
        <button type="button" className={LIGHT_BUTTON} onClick={onCancel}>
          {t('refs.cancel')}
        </button>
      </div>
    </form>
  );
}
