import type { SyllabusChapter } from '@kiwiteach/shared';
import { t } from '../../../i18n';
import { SELECT } from '../chapter-picker';

/** Chapters by subject; "" is the whole collection (or, with `allLabel`, every material). */
export function ChapterSelect({
  chapters,
  value,
  onChange,
  allLabel,
  label = t('materials.chapter'),
}: {
  chapters: SyllabusChapter[];
  value: string;
  onChange: (value: string) => void;
  allLabel?: string;
  label?: string;
}) {
  const subjects = [...new Set(chapters.map((c) => c.subjectName ?? ''))];
  return (
    <select
      aria-label={label}
      className={`${SELECT} w-auto max-w-full`}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      {allLabel && <option value="">{allLabel}</option>}
      <option value={allLabel ? 'none' : ''}>{t('materials.wholeCollection')}</option>
      {subjects.map((s) => (
        <optgroup key={s} label={s || t('materials.noSubject')}>
          {chapters
            .filter((c) => (c.subjectName ?? '') === s)
            .map((c) => (
              <option key={c.id} value={c.id}>
                {[c.className, c.name].filter(Boolean).join(' · ')}
              </option>
            ))}
        </optgroup>
      ))}
    </select>
  );
}
