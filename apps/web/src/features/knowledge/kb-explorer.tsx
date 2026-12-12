import type { KnowledgeBase, SyllabusChapter } from '@kiwiteach/shared';
import { ArrowLeft, FileText } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { t } from '../../i18n';
import { DARK_BUTTON, LIGHT_BUTTON } from '../../workspace';
import { Metric } from '../admin/admin-kit';
import { useSyllabus } from '../question-bank/tools/use-content';
import { failureText } from '../review/errors';
import { Card } from '../settings/card';
import { ChapterFiles } from './chapter-files';
import { DraftsPanel } from './drafts-panel';
import { GenerateForm } from './generate-form';
import { NotesButton } from './notes-button';
import { BOX, ERROR, MUTED } from './ui';
import { useAddChapter } from './use-knowledge';

/** One collection's chapters by class and subject; a chosen chapter's files and AI tools. */
export function KbExplorer({ base, onBack }: { base: KnowledgeBase; onBack: () => void }) {
  const syllabus = useSyllabus(base.id);
  const [chapterId, setChapterId] = useState<string | null>(null);
  const chapters = syllabus.data?.chapters ?? [];
  const chapter = chapters.find((c) => c.id === chapterId);
  const groups = new Map<string, SyllabusChapter[]>();
  for (const ch of chapters) {
    const key = `${ch.className ?? '—'} · ${ch.subjectName ?? '—'}`;
    groups.set(key, [...(groups.get(key) ?? []), ch]);
  }
  return (
    <div className="grid min-w-0 gap-4">
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-kiwi-border bg-kiwi-surface px-3 py-2.5">
        <button type="button" className={LIGHT_BUTTON} onClick={onBack}>
          <ArrowLeft aria-hidden="true" className="size-4" />
          {t('kb.back')}
        </button>
        <span className="grid min-w-0 flex-1">
          <h2 className="truncate font-semibold text-kiwi-text text-sm">{base.name}</h2>
          <span className="truncate text-[11px] text-kiwi-muted">
            {base.exam ? `${base.exam} · ` : ''}
            {t('adminUi.kb.explorer')}
          </span>
        </span>
        <Metric label={t('adminUi.kb.chapters')} value={chapters.length} />
        <Metric label={t('adminUi.kb.files')} value={base.fileCount} />
        <Metric label={t('adminUi.kb.questions')} value={base.questionCount} />
      </div>
      <div className="grid gap-4 md:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
        <nav
          aria-label={t('kb.chapters')}
          className="grid content-start gap-3 self-start rounded-xl border border-kiwi-border bg-kiwi-surface p-2"
        >
          {syllabus.isPending && <p className={MUTED}>{t('common.loading')}</p>}
          {syllabus.isError && <p className={ERROR}>{failureText(syllabus.error)}</p>}
          {syllabus.data && chapters.length === 0 && <p className={MUTED}>{t('kb.noChapters')}</p>}
          {[...groups].map(([name, list]) => (
            <div key={name} className="grid gap-1">
              <h3 className="px-2 font-semibold text-[10px] text-kiwi-muted uppercase tracking-widest">
                {name}
              </h3>
              {list.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  aria-current={ch.id === chapterId || undefined}
                  onClick={() => setChapterId(ch.id)}
                  className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-kiwi-hover aria-[current]:bg-kiwi-hover aria-[current]:font-medium"
                >
                  <FileText aria-hidden="true" className="size-4 shrink-0 text-kiwi-muted" />
                  <span className="min-w-0 flex-1 truncate">{ch.name}</span>
                  <span className="text-kiwi-muted text-xs">{ch.questionCount}</span>
                </button>
              ))}
            </div>
          ))}
          <NewChapter kbId={base.id} chapters={chapters} onAdded={setChapterId} />
        </nav>
        <div className="grid min-w-0 content-start gap-4">
          {!chapter && <p className={MUTED}>{t('kb.pickChapter')}</p>}
          {chapter && (
            <>
              <Card title={t('kb.files', { chapter: chapter.name })}>
                <ChapterFiles kbId={base.id} chapterId={chapter.id} />
              </Card>
              <Card title={t('gen.title')}>
                <GenerateForm kbId={base.id} chapters={[chapter]} fixed />
                <NotesButton kbId={base.id} chapterId={chapter.id} />
              </Card>
              <Card title={t('drafts.title')}>
                <DraftsPanel kbId={base.id} chapterId={chapter.id} />
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function NewChapter({
  kbId,
  chapters,
  onAdded,
}: {
  kbId: string;
  chapters: SyllabusChapter[];
  onAdded: (id: string) => void;
}) {
  const add = useAddChapter(kbId);
  const last = chapters.at(-1);
  const [f, setF] = useState({
    className: last?.className ?? '',
    subjectName: last?.subjectName ?? '',
    name: '',
  });
  const ready = f.className.trim() && f.subjectName.trim() && f.name.trim();
  function submit(e: FormEvent) {
    e.preventDefault();
    add.mutate(
      { className: f.className.trim(), subjectName: f.subjectName.trim(), name: f.name.trim() },
      {
        onSuccess: ({ id }) => {
          setF((old) => ({ ...old, name: '' }));
          onAdded(id);
        },
      },
    );
  }
  const field = (key: keyof typeof f, label: string) => (
    <input
      aria-label={label}
      placeholder={label}
      className={`${BOX} w-full`}
      value={f[key]}
      maxLength={key === 'name' ? 200 : 80}
      onChange={(e) => setF((old) => ({ ...old, [key]: e.target.value }))}
    />
  );
  return (
    <form onSubmit={submit} className="grid gap-1.5 border-kiwi-border border-t pt-3">
      <h3 className="font-medium text-xs">{t('kb.addChapter')}</h3>
      {field('className', t('kb.className'))}
      {field('subjectName', t('kb.subjectName'))}
      {field('name', t('kb.chapterName'))}
      <button type="submit" className={DARK_BUTTON} disabled={!ready || add.isPending}>
        {t('kb.addChapter')}
      </button>
      {add.error && <p className={ERROR}>{failureText(add.error)}</p>}
    </form>
  );
}
