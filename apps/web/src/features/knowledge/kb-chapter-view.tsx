import type { KnowledgeBase, SyllabusChapter } from '@kiwiteach/shared';
import { ArrowLeft } from 'lucide-react';
import { t } from '../../i18n';
import { AdminSection, Chip, Metric } from '../admin/admin-kit';
import { ChapterFiles } from './chapter-files';
import { DraftsPanel } from './drafts-panel';
import { GenerateForm } from './generate-form';
import { NotesButton } from './notes-button';

/** An opened chapter: its context files, AI generation (jobs) and drafts. */
export function KbChapterView({
  base,
  chapter,
  onBack,
}: {
  base: KnowledgeBase;
  chapter: SyllabusChapter;
  onBack: () => void;
}) {
  return (
    <div className="grid min-w-0 gap-4">
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-kiwi-border bg-kiwi-surface px-3 py-2.5">
        <button
          type="button"
          onClick={onBack}
          aria-label={t('kbx.backToChapters')}
          title={t('kbx.backToChapters')}
          className="grid size-8 shrink-0 place-items-center rounded-lg border border-kiwi-border bg-kiwi-surface-muted text-kiwi-faint hover:bg-violet-50 hover:text-violet-600 dark:hover:bg-violet-400/10"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
        </button>
        <span className="grid min-w-0 flex-1">
          <span className="truncate font-medium text-[9px] text-kiwi-muted uppercase tracking-wide">
            {base.name} · {chapter.className ?? '—'} · {chapter.subjectName ?? '—'}
          </span>
          <span className="flex min-w-0 items-center gap-2">
            {chapter.chapterNumber !== null && (
              <Chip>
                {t('kbx.chapterNo', { n: String(chapter.chapterNumber).padStart(2, '0') })}
              </Chip>
            )}
            <span className="truncate font-semibold text-kiwi-text text-sm">{chapter.name}</span>
          </span>
        </span>
        <Metric label={t('adminUi.kb.questions')} value={chapter.questionCount} />
        <Metric label={t('kbx.retired')} value={chapter.retiredCount} />
        <Metric label={t('kbx.topics')} value={chapter.topics.length} />
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <AdminSection title={t('kb.files', { chapter: chapter.name })}>
          <ChapterFiles kbId={base.id} chapterId={chapter.id} />
        </AdminSection>
        <AdminSection title={t('gen.title')}>
          <GenerateForm kbId={base.id} chapters={[chapter]} fixed />
          <NotesButton kbId={base.id} chapterId={chapter.id} />
        </AdminSection>
      </div>
      <AdminSection title={t('drafts.title')}>
        <DraftsPanel kbId={base.id} chapterId={chapter.id} />
      </AdminSection>
    </div>
  );
}
