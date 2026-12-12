import { useState } from 'react';
import { t } from '../../i18n';
import { Button, QuietButton } from '../../ui';
import { SELECT } from '../question-bank/chapter-picker';
import { BankMapCanvas } from './bank-map-canvas';
import { branchIds, initialOpen } from './layout';
import { type BankMapScope, useBankMap } from './use-bank-map';

/**
 * The question-bank mind map with its collection picker: subjects, classes,
 * chapters and topics with counts. Used in the teachers' question bank
 * (Browse > Map) and in Admin > Question table (every collection).
 */
export function BankMapView({
  scope,
  collectionId: fixed,
  onOpenChapter,
}: {
  scope: BankMapScope;
  /** Show this collection (the page's own picker chooses it); otherwise a picker is shown. */
  collectionId?: string;
  onOpenChapter: (chapterId: string, collectionId: string) => void;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const collectionId = fixed ?? picked;
  const map = useBankMap(scope, collectionId);
  const tree = map.data?.tree ?? null;
  const [openState, setOpenState] = useState<{ root: string; ids: Set<string> } | null>(null);
  const open =
    tree && openState?.root === tree.id ? openState.ids : tree ? initialOpen(tree) : null;
  const setOpen = (ids: Set<string>) => tree && setOpenState({ root: tree.id, ids });

  if (map.isPending) return <p className="text-kiwi-muted text-sm">{t('common.loading')}</p>;
  if (map.isError) {
    return (
      <div className="grid justify-items-start gap-2 text-sm">
        <p role="alert">{t('bankMap.loadFailed')}</p>
        <Button onClick={() => map.refetch()}>{t('common.retry')}</Button>
      </div>
    );
  }
  const collections = map.data.collections;
  return (
    <div className="grid min-w-0 gap-3">
      <div className="grid gap-1">
        <h2 className="font-semibold">{t('bankMap.title')}</h2>
        <p className="text-kiwi-muted text-sm">{t('bankMap.about')}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {!fixed && collections.length > 1 && (
          <label className="flex items-center gap-2 text-kiwi-muted text-xs">
            {t('bankMap.collection')}
            <select
              className={`${SELECT} w-auto`}
              value={tree?.id ?? ''}
              onChange={(e) => setPicked(e.target.value)}
            >
              {collections.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {tree && (
          <>
            <QuietButton
              className="border border-kiwi-border"
              onClick={() => setOpen(new Set(branchIds(tree)))}
            >
              {t('bankMap.expandAll')}
            </QuietButton>
            <QuietButton
              className="border border-kiwi-border"
              onClick={() => setOpen(new Set([tree.id]))}
            >
              {t('bankMap.collapse')}
            </QuietButton>
          </>
        )}
      </div>
      {tree && open ? (
        <BankMapCanvas
          root={tree}
          open={open}
          onToggle={(id) => {
            const next = new Set(open);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            setOpen(next);
          }}
          onOpenChapter={(chapterId) => onOpenChapter(chapterId, tree.id)}
        />
      ) : (
        <p className="text-kiwi-muted text-sm">{t('bankMap.empty')}</p>
      )}
    </div>
  );
}
