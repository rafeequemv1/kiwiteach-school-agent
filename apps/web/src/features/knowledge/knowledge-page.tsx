import type { KnowledgeBase } from '@kiwiteach/shared';
import type { LucideIcon } from 'lucide-react';
import {
  Atom,
  BookOpen,
  ChevronRight,
  DatabaseZap,
  FlaskConical,
  Pencil,
  PlusCircle,
  Sigma,
  Trash2,
} from 'lucide-react';
import { useId, useState } from 'react';
import { Dialog } from '../../dialog';
import { t } from '../../i18n';
import { AdminToolbar, Chip, ConfirmDelete, EmptyState, Metric, PRIMARY } from '../admin/admin-kit';
import { failureText } from '../review/errors';
import { BaseForm } from './base-form';
import { KbExplorer } from './kb-explorer';
import { ERROR, MUTED } from './ui';
import { useBases, useDeleteBase } from './use-knowledge';

/** The old Knowledge cards' colour themes, cycled by position. */
const THEMES: { border: string; box: string; icon: LucideIcon }[] = [
  {
    border: 'border-l-indigo-500',
    box: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-400/15 dark:text-indigo-300',
    icon: BookOpen,
  },
  {
    border: 'border-l-emerald-500',
    box: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-400/15 dark:text-emerald-300',
    icon: FlaskConical,
  },
  {
    border: 'border-l-amber-500',
    box: 'bg-amber-50 text-amber-600 dark:bg-amber-400/15 dark:text-amber-300',
    icon: Sigma,
  },
  {
    border: 'border-l-rose-500',
    box: 'bg-rose-50 text-rose-600 dark:bg-rose-400/15 dark:text-rose-300',
    icon: Atom,
  },
];

/**
 * Admin → Knowledge (the old Knowledge and Knowledge explorer pages): a
 * metric strip with "New collection", then one coloured card per collection
 * (an exam's classes, subjects and chapters with the files the AI reads),
 * each opening the explorer.
 */
export function AdminKnowledge() {
  const bases = useBases();
  const [openId, setOpenId] = useState<string | null>(null);
  const [form, setForm] = useState<KnowledgeBase | 'new' | null>(null);
  const list = bases.data?.bases ?? [];
  const open = list.find((b) => b.id === openId);
  if (open) return <KbExplorer base={open} onBack={() => setOpenId(null)} />;
  const sum = (key: 'chapterCount' | 'fileCount' | 'questionCount') =>
    list.reduce((n, b) => n + b[key], 0).toLocaleString('en-IN');
  return (
    <div className="grid min-w-0 gap-4">
      <AdminToolbar
        actions={
          <button type="button" className={PRIMARY} onClick={() => setForm('new')}>
            <PlusCircle aria-hidden="true" className="size-4" />
            {t('kb.create')}
          </button>
        }
      >
        <Metric label={t('kb.list')} value={bases.isPending ? '…' : list.length} />
        <Metric label={t('adminUi.kb.chapters')} value={sum('chapterCount')} />
        <Metric label={t('adminUi.kb.files')} value={sum('fileCount')} />
        <Metric label={t('adminUi.kb.questions')} value={sum('questionCount')} />
        <Metric label={t('adminUi.kb.storage')} value={t('adminUi.kb.storageValue')} />
      </AdminToolbar>
      <p className="text-[12px] text-kiwi-muted">{t('kb.about')}</p>
      {bases.isPending && <p className={MUTED}>{t('common.loading')}</p>}
      {bases.isError && <p className={ERROR}>{failureText(bases.error)}</p>}
      {bases.data && list.length === 0 && (
        <EmptyState icon={DatabaseZap}>{t('kb.none')}</EmptyState>
      )}
      <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
        {list.map((b, i) => (
          <BaseCard
            key={b.id}
            base={b}
            theme={THEMES[i % THEMES.length] ?? THEMES[0]}
            onOpen={() => setOpenId(b.id)}
            onEdit={() => setForm(b)}
          />
        ))}
      </ul>
      {form && (
        <BaseDialog base={form === 'new' ? undefined : form} onClose={() => setForm(null)} />
      )}
    </div>
  );
}

function BaseCard({
  base,
  theme,
  onOpen,
  onEdit,
}: {
  base: KnowledgeBase;
  theme: (typeof THEMES)[number] | undefined;
  onOpen: () => void;
  onEdit: () => void;
}) {
  const remove = useDeleteBase();
  const [confirming, setConfirming] = useState(false);
  const error = failureText(remove.error);
  const Icon = theme?.icon ?? BookOpen;
  return (
    <li
      className={`group relative flex min-h-[150px] min-w-0 flex-col justify-between gap-3 rounded-xl border border-kiwi-border border-l-4 bg-kiwi-surface p-4 shadow-sm transition-shadow hover:shadow-md ${theme?.border}`}
    >
      <div className="flex items-start justify-between gap-2">
        <span
          className={`grid size-8 place-items-center rounded-lg transition-transform group-hover:scale-110 ${theme?.box}`}
        >
          <Icon aria-hidden="true" className="size-[18px]" />
        </span>
        <span className="flex items-center gap-1">
          {base.isCatalog && <Chip tone="teal">{t('kb.catalog')}</Chip>}
          <button
            type="button"
            title={t('kb.edit')}
            aria-label={`${t('kb.edit')}: ${base.name}`}
            onClick={onEdit}
            className="grid size-7 place-items-center rounded-full bg-kiwi-surface-muted text-kiwi-faint hover:bg-kiwi-hover hover:text-kiwi-text"
          >
            <Pencil aria-hidden="true" className="size-3.5" />
          </button>
          <button
            type="button"
            title={t('kb.delete')}
            aria-label={`${t('kb.delete')}: ${base.name}`}
            disabled={remove.isPending}
            onClick={() => {
              remove.reset();
              setConfirming(true);
            }}
            className="grid size-7 place-items-center rounded-full bg-kiwi-surface-muted text-kiwi-faint hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-400/10"
          >
            <Trash2 aria-hidden="true" className="size-3.5" />
          </button>
        </span>
      </div>
      <button type="button" onClick={onOpen} className="grid min-w-0 text-left">
        <span className="truncate font-semibold text-kiwi-text text-xs leading-tight">
          {base.name}
        </span>
        <span className="truncate font-medium text-[9px] text-kiwi-muted uppercase tracking-wide">
          {base.exam ||
            (base.isCatalog ? t('adminUi.kb.platformCurriculum') : t('adminUi.kb.synced'))}
        </span>
        <span className="mt-1 text-[10px] text-kiwi-muted">
          {t('kb.counts', {
            chapters: base.chapterCount,
            files: base.fileCount,
            questions: base.questionCount,
          })}
        </span>
      </button>
      <button
        type="button"
        onClick={onOpen}
        className="inline-flex items-center justify-center gap-1 rounded-md border border-kiwi-border py-1.5 font-semibold text-[10px] text-kiwi-text-2 uppercase tracking-wide hover:bg-kiwi-hover"
      >
        {t('kb.open')}
        <ChevronRight aria-hidden="true" className="size-3.5" />
      </button>
      {error && !confirming && (
        <p role="alert" className={ERROR}>
          {error}
        </p>
      )}
      {confirming && (
        <ConfirmDelete
          name={base.name}
          kind={t('adminUi.kind.kb')}
          warning={base.isCatalog ? t('adminUi.kb.catalogWarning') : undefined}
          busy={remove.isPending}
          error={error}
          onClose={() => setConfirming(false)}
          onConfirm={() => remove.mutate(base.id, { onSuccess: () => setConfirming(false) })}
        />
      )}
    </li>
  );
}

/** The old "New knowledge base" modal, also used to edit one. */
function BaseDialog({ base, onClose }: { base?: KnowledgeBase; onClose: () => void }) {
  const titleId = useId();
  return (
    <Dialog onClose={onClose} labelledBy={titleId} closeOnBackdrop>
      <div className="grid w-full max-w-md gap-4 rounded-2xl border border-kiwi-border bg-kiwi-surface p-6 text-kiwi-text shadow-xl">
        <h2 id={titleId} className="font-semibold text-lg tracking-tight">
          {t(base ? 'kb.edit' : 'adminUi.kb.newTitle')}
        </h2>
        <BaseForm base={base} onDone={onClose} />
      </div>
    </Dialog>
  );
}
