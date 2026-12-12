import { useState } from 'react';
import { t } from '../../../i18n';
import { SELECT } from '../../question-bank/chapter-picker';
import { useCollectionChapters, useCollections } from './use-question-table';

/**
 * Pick a chapter of any collection: to move a question, or re-attach one
 * whose chapter no longer exists. `value` '' keeps the current chapter.
 */
export function ChapterSelect({
  initialCollection,
  value,
  onChange,
}: {
  initialCollection: string | null;
  value: string;
  onChange: (chapterId: string) => void;
}) {
  const collections = useCollections();
  const [kbId, setKbId] = useState(initialCollection ?? '');
  const chapters = useCollectionChapters(kbId || null);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        aria-label={t('qtable.collection')}
        className={`${SELECT} w-auto max-w-56`}
        value={kbId}
        onChange={(e) => {
          setKbId(e.target.value);
          onChange('');
        }}
      >
        <option value="">{t('qtable.pickCollection')}</option>
        {(collections.data?.collections ?? []).map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
      <select
        aria-label={t('qtable.moveTo')}
        className={`${SELECT} w-auto max-w-72`}
        value={value}
        disabled={!kbId}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">{t('qtable.keepChapter')}</option>
        {(chapters.data?.chapters ?? []).map((c) => (
          <option key={c.id} value={c.id}>
            {[c.className, c.subjectName, c.name].filter(Boolean).join(' · ')}
          </option>
        ))}
      </select>
    </div>
  );
}
