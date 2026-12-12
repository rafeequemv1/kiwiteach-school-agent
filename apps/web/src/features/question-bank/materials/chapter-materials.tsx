import { useState } from 'react';
import { t } from '../../../i18n';
import { MaterialItem } from './material-item';
import { schoolFileUrl, useSchoolMaterials } from './use-materials';

/**
 * The study materials of an open chapter, for a school's teachers: the
 * chapter's own and those for its whole collection. Hidden when there are none.
 */
export function ChapterMaterials({
  schoolId,
  kbId,
  chapterId,
}: {
  schoolId: string;
  kbId: string;
  chapterId: string;
}) {
  const materials = useSchoolMaterials(schoolId, kbId, chapterId);
  const [shown, setShown] = useState(true);
  const list = materials.data?.materials ?? [];
  if (list.length === 0) return null;
  return (
    <section aria-label={t('materials.title')} className="grid gap-2">
      <button
        type="button"
        aria-expanded={shown}
        onClick={() => setShown((v) => !v)}
        className="justify-self-start font-medium text-kiwi-text-2 text-sm hover:text-kiwi-text"
      >
        {t('materials.count', { count: list.length })} {shown ? '▾' : '▸'}
      </button>
      {shown && (
        <ul className="grid gap-2">
          {list.map((m) => (
            <MaterialItem key={m.id} material={m} fileUrl={schoolFileUrl(schoolId, m.id)} />
          ))}
        </ul>
      )}
    </section>
  );
}
