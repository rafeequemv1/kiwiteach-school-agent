import { DIFFICULTIES, QUESTION_GAPS, QUESTION_VISUALS, type QuestionGap } from '@kiwiteach/shared';
import { useMemo } from 'react';
import { t } from '../../../i18n';
import { SELECT } from '../../question-bank/chapter-picker';
import { useCollectionChapters, useCollections } from './use-question-table';

const KINDS = ['mcq', 'assertion', 'matching', 'statements', 'other'] as const;

export interface FilterState {
  collectionId: string;
  chapterId: string;
  subject: string;
  difficulty: string;
  kind: string;
  visual: string;
  search: string;
  gaps: QuestionGap[];
  retired: boolean;
}

export const NO_FILTERS: FilterState = {
  collectionId: '',
  chapterId: '',
  subject: '',
  difficulty: '',
  kind: '',
  visual: '',
  search: '',
  gaps: [],
  retired: false,
};

/** The question table's filter bar: collection, chapter, subject, difficulty, style, words, gaps. */
export function TableFilters({
  value,
  onChange,
}: {
  value: FilterState;
  onChange: (patch: Partial<FilterState>) => void;
}) {
  const collections = useCollections();
  const orphans = value.gaps.includes('chapter');
  const chapters = useCollectionChapters(orphans ? null : value.collectionId || null);
  const list = chapters.data?.chapters ?? [];
  const subjects = useMemo(
    () => [...new Set(list.flatMap((c) => (c.subjectName ? [c.subjectName] : [])))].sort(),
    [list],
  );
  const shown = list.filter((c) => !value.subject || c.subjectName === value.subject);
  const toggleGap = (gap: QuestionGap) =>
    onChange({
      gaps: value.gaps.includes(gap) ? value.gaps.filter((g) => g !== gap) : [...value.gaps, gap],
    });

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label={t('qtable.collection')}
          className={`${SELECT} w-auto max-w-60`}
          value={value.collectionId}
          disabled={orphans}
          onChange={(e) => onChange({ collectionId: e.target.value, chapterId: '', subject: '' })}
        >
          <option value="">{t('qtable.pickCollection')}</option>
          {(collections.data?.collections ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          aria-label={t('own.subject')}
          className={`${SELECT} w-auto`}
          value={value.subject}
          disabled={orphans}
          onChange={(e) => onChange({ subject: e.target.value, chapterId: '' })}
        >
          <option value="">
            {t('own.subject')}: {t('bank.all')}
          </option>
          {subjects.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select
          aria-label={t('own.chapter')}
          className={`${SELECT} w-auto max-w-60`}
          value={value.chapterId}
          disabled={orphans}
          onChange={(e) => onChange({ chapterId: e.target.value })}
        >
          <option value="">
            {t('own.chapter')}: {t('bank.all')}
          </option>
          {shown.map((c) => (
            <option key={c.id} value={c.id}>
              {c.className ? `${c.className} · ` : ''}
              {c.name} ({c.questionCount})
            </option>
          ))}
        </select>
        <select
          aria-label={t('bank.difficulty')}
          className={`${SELECT} w-auto`}
          value={value.difficulty}
          onChange={(e) => onChange({ difficulty: e.target.value })}
        >
          <option value="">
            {t('bank.difficulty')}: {t('bank.all')}
          </option>
          {DIFFICULTIES.map((d) => (
            <option key={d}>{d}</option>
          ))}
        </select>
        <select
          aria-label={t('bank.kind')}
          className={`${SELECT} w-auto`}
          value={value.kind}
          onChange={(e) => onChange({ kind: e.target.value })}
        >
          <option value="">
            {t('bank.kind')}: {t('bank.all')}
          </option>
          {KINDS.map((k) => (
            <option key={k} value={k}>
              {t(`bank.kind.${k}`)}
            </option>
          ))}
        </select>
        <select
          aria-label={t('bank.visual')}
          className={`${SELECT} w-auto`}
          value={value.visual}
          onChange={(e) => onChange({ visual: e.target.value })}
        >
          <option value="">
            {t('bank.visual')}: {t('bank.all')}
          </option>
          {QUESTION_VISUALS.map((v) => (
            <option key={v} value={v}>
              {t(`bank.visual.${v}`)}
            </option>
          ))}
        </select>
        <input
          type="search"
          aria-label={t('qtable.search')}
          placeholder={t('qtable.search')}
          value={value.search}
          onChange={(e) => onChange({ search: e.target.value })}
          className={`${SELECT} w-52`}
        />
        <label className="flex items-center gap-1.5 text-xs">
          <input
            type="checkbox"
            checked={value.retired}
            onChange={(e) => onChange({ retired: e.target.checked })}
          />
          {t('qtable.retired')}
        </label>
      </div>
      <fieldset className="flex flex-wrap items-center gap-1.5">
        <legend className="mr-2 float-left text-kiwi-muted text-xs">{t('qtable.gaps')}</legend>
        {QUESTION_GAPS.map((gap) => (
          <button
            key={gap}
            type="button"
            aria-pressed={value.gaps.includes(gap)}
            onClick={() => toggleGap(gap)}
            className={`rounded-full border px-2.5 py-1 text-xs ${
              value.gaps.includes(gap)
                ? 'border-brand-600 bg-brand-600 text-white'
                : 'border-kiwi-border text-kiwi-text-2 hover:bg-kiwi-hover'
            }`}
          >
            {t(`qtable.gap.${gap}`)}
          </button>
        ))}
      </fieldset>
    </div>
  );
}
