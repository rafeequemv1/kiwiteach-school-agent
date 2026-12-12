import type { Material, SyllabusChapter } from '@kiwiteach/shared';
import { useState } from 'react';
import { t } from '../../../i18n';
import { CenteredMessage } from '../../../ui';
import { LIGHT_BUTTON } from '../../../workspace';
import { ConfirmDelete } from '../../admin/admin-kit';
import { failureText } from '../../review/errors';
import { SELECT } from '../chapter-picker';
import { useSyllabus } from '../tools/use-content';
import { AiNotesForm } from './ai-notes-form';
import { ChapterSelect } from './chapter-select';
import { MaterialForm } from './material-form';
import { MaterialItem } from './material-item';
import {
  adminFileUrl,
  useAdminMaterials,
  useDeleteMaterial,
  useEditMaterial,
} from './use-materials';

/**
 * Study materials of one collection, for KiwiTeach operators (the old admin
 * console's Study Materials page): add files, links and notes by chapter;
 * schools that may use the collection see them in their question bank.
 */
export function MaterialsPanel({ kbId }: { kbId: string }) {
  const materials = useAdminMaterials(kbId);
  const syllabus = useSyllabus(kbId);
  const [filter, setFilter] = useState('');
  const chapters = syllabus.data?.chapters ?? [];
  const list = (materials.data?.materials ?? []).filter(
    (m) => !filter || (filter === 'none' ? m.chapterId === null : m.chapterId === filter),
  );

  return (
    <div className="grid gap-4">
      <p className="text-kiwi-muted text-sm">{t('materials.about')}</p>
      <MaterialForm kbId={kbId} chapters={chapters} />
      <AiNotesForm kbId={kbId} chapters={chapters} />
      <div className="flex flex-wrap items-center gap-2">
        <ChapterSelect
          chapters={chapters}
          value={filter}
          onChange={setFilter}
          allLabel={t('materials.allChapters')}
        />
        {materials.data && (
          <span className="text-kiwi-muted text-sm">
            {t('materials.count', { count: list.length })}
          </span>
        )}
      </div>
      {materials.isPending && <CenteredMessage>{t('common.loading')}</CenteredMessage>}
      {materials.isError && <p className="text-rose-600 text-sm">{t('admin.loadFailed')}</p>}
      {materials.data && list.length === 0 && (
        <p className="py-6 text-center text-kiwi-muted text-sm">{t('materials.none')}</p>
      )}
      <ul className="grid gap-2">
        {list.map((m) => (
          <OperatorItem key={m.id} kbId={kbId} material={m} chapters={chapters} />
        ))}
      </ul>
    </div>
  );
}

function OperatorItem({
  kbId,
  material: m,
  chapters,
}: {
  kbId: string;
  material: Material;
  chapters: SyllabusChapter[];
}) {
  const edit = useEditMaterial(kbId);
  const remove = useDeleteMaterial(kbId);
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [title, setTitle] = useState(m.title);
  const [chapterId, setChapterId] = useState(m.chapterId ?? '');
  const error = failureText(edit.error ?? remove.error);
  return (
    <MaterialItem material={m} fileUrl={adminFileUrl(m.id)}>
      <button type="button" className={LIGHT_BUTTON} onClick={() => setEditing((v) => !v)}>
        {t('materials.edit')}
      </button>
      <button
        type="button"
        className={`${LIGHT_BUTTON} text-rose-600`}
        disabled={remove.isPending}
        onClick={() => {
          remove.reset();
          setConfirming(true);
        }}
      >
        {t('materials.delete')}
      </button>
      {confirming && (
        <ConfirmDelete
          name={m.title}
          kind={t('adminUi.kind.material')}
          busy={remove.isPending}
          error={failureText(remove.error)}
          onClose={() => setConfirming(false)}
          onConfirm={() => remove.mutate(m.id, { onSuccess: () => setConfirming(false) })}
        />
      )}
      {editing && (
        <form
          className="flex w-full flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            edit.mutate(
              { id: m.id, body: { title: title.trim(), chapterId: chapterId || null } },
              { onSuccess: () => setEditing(false) },
            );
          }}
        >
          <input
            aria-label={t('materials.titleLabel')}
            className={`${SELECT} w-64 max-w-full`}
            value={title}
            maxLength={200}
            onChange={(e) => setTitle(e.target.value)}
          />
          <ChapterSelect chapters={chapters} value={chapterId} onChange={setChapterId} />
          <button type="submit" className={LIGHT_BUTTON} disabled={!title.trim() || edit.isPending}>
            {t('materials.save')}
          </button>
        </form>
      )}
      {error && (
        <p role="alert" className="w-full text-rose-600 text-xs">
          {error}
        </p>
      )}
    </MaterialItem>
  );
}
