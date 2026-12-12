import { useState } from 'react';
import { t } from '../../../i18n';
import { SELECT } from '../chapter-picker';
import { useCollections, useSyllabus } from '../tools/use-content';

/**
 * A chapter of any collection (the knowledge-base chapters): pick the
 * collection, then the chapter. `value` is the chapter id, or '' for none.
 */
export function ChapterField({
  kbId: initialKb,
  value,
  onChange,
  noneLabel,
}: {
  kbId: string | null;
  value: string;
  onChange: (chapterId: string) => void;
  noneLabel: string;
}) {
  const collections = useCollections();
  const list = collections.data?.collections ?? [];
  const [picked, setPicked] = useState(initialKb);
  const kbId = picked ?? list[0]?.id ?? null;
  const syllabus = useSyllabus(kbId);
  const chapters = syllabus.data?.chapters ?? [];
  const subjects = [...new Set(chapters.map((c) => c.subjectName ?? ''))];
  return (
    <span className="flex flex-wrap gap-2">
      <select
        aria-label={t('content.collection')}
        className={`${SELECT} w-auto max-w-full`}
        value={kbId ?? ''}
        onChange={(e) => {
          setPicked(e.target.value);
          onChange('');
        }}
      >
        {list.map((k) => (
          <option key={k.id} value={k.id}>
            {k.name}
          </option>
        ))}
      </select>
      <select
        aria-label={t('refs.chapter')}
        className={`${SELECT} w-auto max-w-full`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">{noneLabel}</option>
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
    </span>
  );
}
