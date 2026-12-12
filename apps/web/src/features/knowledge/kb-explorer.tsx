import type { KbFile, KnowledgeBase, SyllabusChapter } from '@kiwiteach/shared';
import { ArrowLeft, ArrowUpCircle, Search, X } from 'lucide-react';
import { useState } from 'react';
import { t } from '../../i18n';
import { AdminLoading, Metric } from '../admin/admin-kit';
import { useSyllabus } from '../question-bank/tools/use-content';
import { failureText } from '../review/errors';
import {
  ChapterCard,
  NewChapterDialog,
  NewChapterTile,
  RenameChapterDialog,
} from './kb-chapter-card';
import { KbChapterView } from './kb-chapter-view';
import { ERROR } from './ui';
import { useAllKbFiles } from './use-knowledge';

const NONE = '—';
const classOf = (c: SyllabusChapter) => c.className ?? NONE;
const subjectOf = (c: SyllabusChapter) => c.subjectName ?? NONE;
const unique = (list: string[]) => [...new Set(list)];
const NOTE = 'font-bold text-[9px] text-kiwi-faint uppercase italic';

/**
 * One collection as the old Knowledge explorer: class tabs across the top,
 * the chosen class's subject chips under them, a search, and the chapters as
 * cards (files by type, status, actions). A chapter opens its files, AI
 * generation and drafts.
 */
export function KbExplorer({ base, onBack }: { base: KnowledgeBase; onBack: () => void }) {
  const syllabus = useSyllabus(base.id);
  const files = useAllKbFiles(base.id);
  const [pickedClass, setPickedClass] = useState<string | null>(null);
  const [pickedSubject, setPickedSubject] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [chapterId, setChapterId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [renaming, setRenaming] = useState<SyllabusChapter | null>(null);

  const chapters = syllabus.data?.chapters ?? [];
  const chapter = chapters.find((c) => c.id === chapterId);
  if (chapter) {
    return <KbChapterView base={base} chapter={chapter} onBack={() => setChapterId(null)} />;
  }

  const classes = unique(chapters.map(classOf));
  const cls = pickedClass && classes.includes(pickedClass) ? pickedClass : (classes[0] ?? null);
  const subjects = unique(chapters.filter((c) => classOf(c) === cls).map(subjectOf));
  const subject =
    pickedSubject && subjects.includes(pickedSubject) ? pickedSubject : (subjects[0] ?? null);
  const term = search.trim().toLowerCase();
  const shown = term
    ? chapters.filter((c) =>
        [c.name, c.className ?? '', c.subjectName ?? ''].some((v) =>
          v.toLowerCase().includes(term),
        ),
      )
    : chapters.filter((c) => classOf(c) === cls && subjectOf(c) === subject);
  const byChapter = new Map<string, KbFile[]>();
  for (const f of files.data?.files ?? []) {
    byChapter.set(f.chapterId, [...(byChapter.get(f.chapterId) ?? []), f]);
  }

  return (
    <div className="grid min-w-0 overflow-hidden rounded-xl border border-kiwi-border bg-kiwi-surface-muted/30">
      <div className="border-kiwi-border border-b bg-kiwi-surface px-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3">
          <div className="flex min-w-0 items-center gap-6 overflow-x-auto">
            <button
              type="button"
              onClick={onBack}
              title={t('kb.back')}
              aria-label={t('kbx.backTo')}
              className="grid size-8 shrink-0 place-items-center rounded-lg border border-kiwi-border bg-kiwi-surface-muted text-kiwi-faint transition-all hover:bg-violet-50 hover:text-violet-600 dark:hover:bg-violet-400/10"
            >
              <ArrowLeft aria-hidden="true" className="size-4" />
            </button>
            <nav aria-label={t('kbx.classes')} className="flex items-center gap-6">
              {classes.map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-current={(!term && name === cls) || undefined}
                  onClick={() => {
                    setPickedClass(name);
                    setPickedSubject(null);
                    setSearch('');
                  }}
                  className="shrink-0 border-transparent border-b-2 px-2 py-1 font-black text-kiwi-faint text-sm uppercase tracking-widest transition-all hover:text-kiwi-text-2 aria-[current]:border-violet-600 aria-[current]:text-violet-600 dark:aria-[current]:border-violet-300 dark:aria-[current]:text-violet-300"
                >
                  {name}
                </button>
              ))}
            </nav>
          </div>
          <div className="flex min-w-0 flex-1 items-center justify-end gap-4">
            <Metric label={t('adminUi.kb.chapters')} value={chapters.length} />
            <Metric label={t('adminUi.kb.files')} value={base.fileCount} />
            <Metric label={t('adminUi.kb.questions')} value={base.questionCount} />
            <div className="relative min-w-[160px] max-w-[320px] flex-1">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-kiwi-faint"
              />
              <input
                type="search"
                aria-label={t('kbx.search')}
                placeholder={t('kbx.search')}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-full border border-kiwi-border bg-kiwi-surface-muted py-1.5 pr-8 pl-9 font-bold text-kiwi-text-2 text-xs outline-none focus:border-violet-500 focus:bg-kiwi-surface"
              />
              {search && (
                <button
                  type="button"
                  aria-label={t('kbx.clearSearch')}
                  onClick={() => setSearch('')}
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-kiwi-faint hover:text-kiwi-text"
                >
                  <X aria-hidden="true" className="size-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 overflow-x-auto border-kiwi-border border-t py-2">
          <span className="mr-1 shrink-0 font-semibold text-[11px] text-kiwi-text">
            {base.name}
          </span>
          {!term &&
            subjects.map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={name === subject}
                onClick={() => setPickedSubject(name)}
                className="shrink-0 rounded-full border border-kiwi-border bg-kiwi-surface px-3 py-1 font-black text-[10px] text-kiwi-muted uppercase tracking-wider transition-all hover:border-emerald-300 aria-pressed:border-emerald-600 aria-pressed:bg-emerald-600 aria-pressed:text-white aria-pressed:shadow-md"
              >
                {name}
              </button>
            ))}
          {term && <span className={NOTE}>{t('kbx.results', { count: shown.length })}</span>}
          {!term && classes.length === 0 && syllabus.data && (
            <span className={NOTE}>{t('kbx.noChapters')}</span>
          )}
        </div>
      </div>
      <div className="p-4 md:p-6">
        {syllabus.isPending && <AdminLoading>{t('common.loading')}</AdminLoading>}
        {syllabus.isError && <p className={ERROR}>{failureText(syllabus.error)}</p>}
        {syllabus.data && (
          <ul className="mx-auto grid max-w-[1600px] grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {!term && <NewChapterTile onClick={() => setAdding(true)} />}
            {shown.map((c) => (
              <ChapterCard
                key={c.id}
                chapter={c}
                files={byChapter.get(c.id) ?? []}
                onOpen={() => setChapterId(c.id)}
                onRename={() => setRenaming(c)}
              />
            ))}
            {term && shown.length === 0 && (
              <li className="col-span-full flex flex-col items-center justify-center py-20 text-kiwi-faint">
                <ArrowUpCircle aria-hidden="true" className="mb-4 size-16 opacity-20" />
                <p className="font-black text-xs uppercase tracking-widest opacity-60">
                  {t('kbx.noMatch')}
                </p>
              </li>
            )}
          </ul>
        )}
      </div>
      {adding && (
        <NewChapterDialog
          kbId={base.id}
          className={cls && cls !== NONE ? cls : ''}
          subjectName={subject && subject !== NONE ? subject : ''}
          onClose={() => setAdding(false)}
          onAdded={(id) => {
            setAdding(false);
            setChapterId(id);
          }}
        />
      )}
      {renaming && <RenameChapterDialog chapter={renaming} onClose={() => setRenaming(null)} />}
    </div>
  );
}
