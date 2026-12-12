import type { Blueprint } from '@kiwiteach/shared';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type * as z from 'zod';
import { Dialog } from '../../dialog';
import { t } from '../../i18n';
import { useBlueprintAdmin, useBlueprints } from '../class-tests/use-blueprints';
import { failureText } from '../review/errors';
import {
  ConfirmDelete,
  ICON_BUTTON,
  ICON_DANGER,
  PANEL,
  PRIMARY,
  TD,
  TH,
  THEAD,
} from './admin-kit';
import { BlueprintForm } from './blueprint-form';

type Row = z.infer<typeof Blueprint>;

const styles = (b: Row) =>
  Object.entries(b.spec.styles ?? {})
    .filter(([, v]) => (v ?? 0) > 0)
    .map(([k, v]) => `${t(`bank.kind.${k}` as 'bank.kind.mcq')} ${v}%`)
    .join(', ') || '—';

const subjects = (b: Row) => b.spec.subjects.map((s) => `${s.subject} ${s.count}`).join(', ');

/**
 * Admin → Blueprints, as the old Exam Paper page: a top card with the note
 * and "New" on the right, a table of exam patterns with edit and delete
 * icons, and the form in a modal.
 */
export function AdminBlueprints() {
  const list = useBlueprints();
  const { save, remove } = useBlueprintAdmin();
  const [editing, setEditing] = useState<Row | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Row | null>(null);
  const close = () => {
    save.reset();
    setEditing(null);
  };
  const rows = list.data?.blueprints ?? [];
  return (
    <div className="grid min-w-0 gap-4">
      <div
        className={`${PANEL} flex flex-col gap-3 p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between`}
      >
        <p className="min-w-0 flex-1 text-[12px] text-kiwi-muted">{t('blueprints.hint')}</p>
        <button type="button" className={PRIMARY} onClick={() => setEditing('new')}>
          <Plus aria-hidden="true" className="size-4" />
          {t('blueprints.new')}
        </button>
      </div>
      {(list.error ?? remove.error) && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(list.error ?? remove.error)}
        </p>
      )}
      <div className={`${PANEL} overflow-hidden shadow-sm`}>
        {list.isPending ? (
          <p className="p-8 text-center text-kiwi-muted text-sm">{t('common.loading')}</p>
        ) : rows.length === 0 ? (
          <p className="p-8 text-center text-kiwi-muted text-sm">{t('adminUi.blueprints.none')}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>{t('blueprints.name')}</th>
                  <th className={TH}>{t('adminUi.blueprints.total')}</th>
                  <th className={TH}>{t('adminUi.blueprints.figures')}</th>
                  <th className={TH}>{t('adminUi.blueprints.styles')}</th>
                  <th className={TH}>{t('adminUi.blueprints.subjects')}</th>
                  <th className={`${TH} w-28`}>{t('adminUi.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-kiwi-border">
                {rows.map((b) => (
                  <tr key={b.id} className="hover:bg-kiwi-hover">
                    <td className={TD}>
                      <div className="font-semibold text-kiwi-text">{b.name}</div>
                      {b.description && (
                        <div className="mt-0.5 line-clamp-2 text-[12px] text-kiwi-muted">
                          {b.description}
                        </div>
                      )}
                    </td>
                    <td className={`${TD} font-mono`}>{b.totalQuestions}</td>
                    <td className={`${TD} font-mono`}>{b.spec.figureCount ?? 0}</td>
                    <td className={`${TD} max-w-[220px] text-[12px] text-kiwi-muted`}>
                      {styles(b)}
                    </td>
                    <td className={`${TD} max-w-[220px] text-[12px] text-kiwi-muted`}>
                      {subjects(b)}
                    </td>
                    <td className={TD}>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          className={ICON_BUTTON}
                          title={t('blueprints.edit')}
                          aria-label={`${t('blueprints.edit')}: ${b.name}`}
                          onClick={() => setEditing(b)}
                        >
                          <Pencil aria-hidden="true" className="size-4" />
                        </button>
                        <button
                          type="button"
                          className={`${ICON_DANGER} text-rose-600`}
                          title={t('blueprints.delete')}
                          aria-label={`${t('blueprints.delete')}: ${b.name}`}
                          disabled={remove.isPending}
                          onClick={() => {
                            remove.reset();
                            setDeleting(b);
                          }}
                        >
                          <Trash2 aria-hidden="true" className="size-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {deleting && (
        <ConfirmDelete
          name={deleting.name}
          kind={t('adminUi.kind.blueprint')}
          busy={remove.isPending}
          error={failureText(remove.error)}
          onClose={() => setDeleting(null)}
          onConfirm={() => remove.mutate(deleting.id, { onSuccess: () => setDeleting(null) })}
        />
      )}
      {editing && (
        <Dialog
          onClose={close}
          label={editing === 'new' ? t('blueprints.new') : t('blueprints.editTitle')}
          className="items-start justify-center overflow-y-auto p-4 sm:p-8"
        >
          <div className="w-full max-w-3xl shadow-xl">
            <BlueprintForm
              initial={editing === 'new' ? null : editing}
              busy={save.isPending}
              error={save.error}
              onCancel={close}
              onSave={(body) =>
                save.mutate(
                  { id: editing === 'new' ? null : editing.id, body },
                  { onSuccess: () => setEditing(null) },
                )
              }
            />
          </div>
        </Dialog>
      )}
    </div>
  );
}
