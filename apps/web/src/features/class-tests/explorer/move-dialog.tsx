import { useState } from 'react';
import { t } from '../../../i18n';
import { FIELD, pathOf, SmallDialog } from './folder-dialog';
import type { ExplorerItem, FolderActions } from './types';

/** "Move to folder…": the picked tests' school's folders, or no folder. */
export function MoveDialog({
  picked,
  actions,
  onDone,
  onClose,
}: {
  picked: ExplorerItem[];
  actions: FolderActions;
  onDone: () => void;
  onClose: () => void;
}) {
  const schoolIds = new Set(picked.map((i) => i.schoolId));
  const schoolId = picked[0]?.schoolId ?? '';
  const folders = actions.folders
    .filter((f) => f.schoolId === schoolId)
    .map((f) => ({ id: f.id, label: pathOf(f, actions.folders) }))
    .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
  const [target, setTarget] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const mixed = schoolIds.size > 1;

  const move = async () => {
    if (mixed) return;
    setBusy(true);
    setError(null);
    try {
      await actions.move(picked, target || null);
      onDone();
      onClose();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <SmallDialog
      title={t('folders.moveTitle', { count: picked.length })}
      submit={t('folders.move')}
      busy={busy}
      error={error}
      onClose={onClose}
      onSubmit={() => void move()}
    >
      {mixed ? (
        <p className="text-[14px] text-kiwi-muted">{t('folders.moveMixed')}</p>
      ) : (
        <label className="grid gap-1 text-kiwi-muted text-xs">
          {t('folders.moveTo')}
          <select value={target} onChange={(e) => setTarget(e.target.value)} className={FIELD}>
            <option value="">{t('folders.unfiled')}</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
        </label>
      )}
    </SmallDialog>
  );
}
