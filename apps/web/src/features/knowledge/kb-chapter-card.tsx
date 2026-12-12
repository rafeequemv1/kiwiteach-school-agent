import type { KbFile, SyllabusChapter } from '@kiwiteach/shared';
import { FileText, FileType, FolderOpen, Pencil, Plus } from 'lucide-react';
import { type FormEvent, useId, useState } from 'react';
import { Dialog } from '../../dialog';
import { t } from '../../i18n';
import { INPUT, LABEL, PRIMARY, SECONDARY } from '../admin/admin-kit';
import { failureText } from '../review/errors';
import { ERROR } from './ui';
import { useAddChapter, useRenameChapter } from './use-knowledge';

type Kind = 'pdf' | 'word' | 'text';
const kindOf = (f: KbFile): Kind =>
  f.contentType === 'application/pdf' ? 'pdf' : f.contentType.includes('word') ? 'word' : 'text';
const KIND_LOOK: Record<Kind, string> = {
  pdf: 'bg-rose-50 text-rose-800 ring-rose-100 dark:bg-rose-400/10 dark:text-rose-300 dark:ring-rose-400/20',
  word: 'bg-indigo-50 text-indigo-800 ring-indigo-100 dark:bg-indigo-400/10 dark:text-indigo-300 dark:ring-indigo-400/20',
  text: 'bg-slate-100 text-slate-700 ring-slate-200 dark:bg-slate-400/10 dark:text-slate-300 dark:ring-slate-400/20',
};

/** The old explorer's dashed "New chapter" tile. */
export function NewChapterTile({ onClick }: { onClick: () => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className="group flex size-full min-h-[220px] flex-col items-center justify-center gap-3 rounded-2xl border-2 border-kiwi-border border-dashed bg-kiwi-surface-muted/50 p-6 transition-all hover:border-violet-400 hover:bg-violet-50/40 dark:hover:bg-violet-400/5"
      >
        <span className="grid size-12 place-items-center rounded-full bg-kiwi-surface text-kiwi-faint shadow-sm transition-all group-hover:text-violet-600 group-hover:shadow-md">
          <Plus aria-hidden="true" className="size-6" />
        </span>
        <span className="font-black text-kiwi-muted text-xs uppercase tracking-widest group-hover:text-violet-600">
          {t('kbx.newChapter')}
        </span>
      </button>
    </li>
  );
}

/**
 * One chapter as the old explorer's card: number, status, name, subject and
 * class, its context files by type; on hover (or focus) the actions.
 */
export function ChapterCard({
  chapter: c,
  files,
  onOpen,
  onRename,
}: {
  chapter: SyllabusChapter;
  files: KbFile[];
  onOpen: () => void;
  onRename: () => void;
}) {
  const ready = files.some((f) => f.status === 'ready');
  const counts = (['pdf', 'word', 'text'] as const)
    .map((k) => [k, files.filter((f) => kindOf(f) === k).length] as const)
    .filter(([, n]) => n > 0);
  return (
    <li
      className={`group relative flex min-h-[220px] min-w-0 flex-col rounded-2xl border bg-kiwi-surface p-4 shadow-sm transition-all hover:shadow-lg ${
        ready ? 'border-amber-200/80 dark:border-amber-400/30' : 'border-kiwi-border'
      }`}
    >
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {c.chapterNumber !== null && (
          <span className="rounded-lg bg-zinc-900 px-2 py-1 font-black text-[10px] text-white uppercase tracking-wide shadow-sm dark:bg-white dark:text-zinc-900">
            {t('kbx.chapterNo', { n: String(c.chapterNumber).padStart(2, '0') })}
          </span>
        )}
        <span
          className={`rounded-full px-2.5 py-0.5 font-bold text-[10px] uppercase tracking-wide ${
            ready
              ? 'bg-amber-100 text-amber-950 ring-1 ring-amber-200/80 dark:bg-amber-400/15 dark:text-amber-200'
              : 'bg-kiwi-surface-muted text-kiwi-muted'
          }`}
        >
          {t(ready ? 'kbx.ready' : 'kbx.draft')}
        </span>
      </div>
      <h3 className="break-words font-bold text-[15px] text-kiwi-text leading-snug">
        <button type="button" onClick={onOpen} className="text-left hover:underline">
          {c.name}
        </button>
      </h3>
      <dl className="mt-3 flex flex-1 flex-col gap-1.5 border-kiwi-border border-t pt-3 text-[12px] text-kiwi-text-2">
        <div className="flex gap-2">
          <dt className="w-16 shrink-0 font-semibold text-kiwi-faint">{t('kb.subjectName')}</dt>
          <dd className="min-w-0 font-medium">{c.subjectName ?? '—'}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="w-16 shrink-0 font-semibold text-kiwi-faint">{t('kb.className')}</dt>
          <dd className="min-w-0 font-medium">{c.className ?? '—'}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="w-16 shrink-0 font-semibold text-kiwi-faint">
            {t('adminUi.kb.questions')}
          </dt>
          <dd className="min-w-0 font-medium tabular-nums">{c.questionCount}</dd>
        </div>
        <div className="flex flex-wrap gap-2 pt-1">
          {counts.length === 0 && (
            <span className="font-medium text-[11px] text-kiwi-faint">{t('kbx.noFiles')}</span>
          )}
          {counts.map(([k, n]) => (
            <span
              key={k}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold text-[11px] ring-1 ${KIND_LOOK[k]}`}
            >
              {k === 'pdf' ? (
                <FileType aria-hidden="true" className="size-3.5" />
              ) : (
                <FileText aria-hidden="true" className="size-3.5" />
              )}
              {t(`kbx.kind.${k}`, { count: n })}
            </span>
          ))}
        </div>
      </dl>
      <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-end gap-2 rounded-2xl bg-zinc-900/0 p-3 opacity-0 transition-all duration-200 group-focus-within:pointer-events-auto group-focus-within:bg-zinc-900/90 group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:bg-zinc-900/90 group-hover:opacity-100">
        <button
          type="button"
          onClick={onOpen}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-white py-2 font-black text-[11px] text-zinc-900 uppercase tracking-wide shadow-sm hover:bg-indigo-50"
        >
          <FolderOpen aria-hidden="true" className="size-4" />
          {t('kbx.openChapter')}
        </button>
        <div className="flex justify-center gap-4 pt-1">
          <button
            type="button"
            onClick={onRename}
            title={t('kbx.rename')}
            aria-label={t('kbx.renameNamed', { name: c.name })}
            className="text-white/70 transition-colors hover:text-white"
          >
            <Pencil aria-hidden="true" className="size-[18px]" />
          </button>
        </div>
      </div>
    </li>
  );
}

const DIALOG =
  'grid w-full max-w-lg gap-4 rounded-2xl border border-kiwi-border bg-kiwi-surface p-6 text-kiwi-text shadow-xl';
const TITLE = 'font-black text-kiwi-text text-sm uppercase tracking-widest';

/** The old "New chapter" modal: class, subject (picked or typed) and name. */
export function NewChapterDialog({
  kbId,
  className,
  subjectName,
  onClose,
  onAdded,
}: {
  kbId: string;
  className: string;
  subjectName: string;
  onClose: () => void;
  onAdded: (id: string) => void;
}) {
  const add = useAddChapter(kbId);
  const [f, setF] = useState({ className, subjectName, name: '' });
  const titleId = useId();
  const ids = { className: useId(), subjectName: useId(), name: useId() };
  const ready = f.className.trim() && f.subjectName.trim() && f.name.trim();
  function submit(e: FormEvent) {
    e.preventDefault();
    add.mutate(
      { className: f.className.trim(), subjectName: f.subjectName.trim(), name: f.name.trim() },
      { onSuccess: ({ id }) => onAdded(id) },
    );
  }
  const field = (key: keyof typeof f, label: string) => (
    <div className="grid gap-1.5">
      <label htmlFor={ids[key]} className={LABEL}>
        {label}
      </label>
      <input
        id={ids[key]}
        className={`${INPUT} font-bold text-sm`}
        value={f[key]}
        maxLength={key === 'name' ? 200 : 80}
        onChange={(e) => setF((old) => ({ ...old, [key]: e.target.value }))}
      />
    </div>
  );
  return (
    <Dialog onClose={onClose} labelledBy={titleId} closeOnBackdrop>
      <form onSubmit={submit} className={DIALOG}>
        <h2 id={titleId} className={TITLE}>
          {t('kbx.newChapter')}
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {field('className', t('kb.className'))}
          {field('subjectName', t('kb.subjectName'))}
        </div>
        {field('name', t('kb.chapterName'))}
        <p className="text-[11px] text-kiwi-muted">{t('kbx.newChapterHint')}</p>
        {add.error && <p className={ERROR}>{failureText(add.error)}</p>}
        <div className="flex gap-3">
          <button type="button" className={`${SECONDARY} flex-1`} onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="submit" className={`${PRIMARY} flex-1`} disabled={!ready || add.isPending}>
            {t('kb.addChapter')}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

/** The old edit modal, for a chapter's display name. */
export function RenameChapterDialog({
  chapter,
  onClose,
}: {
  chapter: SyllabusChapter;
  onClose: () => void;
}) {
  const rename = useRenameChapter();
  const [name, setName] = useState(chapter.name);
  const titleId = useId();
  const inputId = useId();
  return (
    <Dialog onClose={onClose} labelledBy={titleId} closeOnBackdrop>
      <form
        className={DIALOG}
        onSubmit={(e) => {
          e.preventDefault();
          rename.mutate({ chapterId: chapter.id, name: name.trim() }, { onSuccess: onClose });
        }}
      >
        <h2 id={titleId} className={TITLE}>
          {t('kbx.rename')}
        </h2>
        <div className="grid gap-1.5">
          <label htmlFor={inputId} className={LABEL}>
            {t('kbx.displayName')}
          </label>
          <input
            id={inputId}
            className={`${INPUT} font-bold text-sm`}
            value={name}
            maxLength={200}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        {rename.error && <p className={ERROR}>{failureText(rename.error)}</p>}
        <div className="flex gap-3">
          <button type="button" className={`${SECONDARY} flex-1`} onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button
            type="submit"
            className={`${PRIMARY} flex-1`}
            disabled={!name.trim() || name.trim() === chapter.name || rename.isPending}
          >
            {t('kb.save')}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
