import type { SyllabusChapter } from '@kiwiteach/shared';
import { useState } from 'react';
import { t } from '../../../i18n';
import { LIGHT_BUTTON } from '../../../workspace';
import { PromptSetSelect } from '../../knowledge/prompt-set-select';
import { useGenerateNotes } from '../../knowledge/use-knowledge';
import { failureText } from '../../review/errors';

/**
 * "Generate with AI" (decision 0024): Workers AI writes revision notes for a
 * chapter from its knowledge files; they are saved as a note material.
 */
export function AiNotesForm({ kbId, chapters }: { kbId: string; chapters: SyllabusChapter[] }) {
  const notes = useGenerateNotes();
  const [chapterId, setChapterId] = useState('');
  const [promptSetId, setPromptSetId] = useState<string | null>(null);
  return (
    <section
      aria-label={t('notes.generateTitle')}
      className="grid gap-2 rounded-xl border border-kiwi-border p-3"
    >
      <h3 className="font-medium text-sm">{t('notes.generateTitle')}</h3>
      <p className="text-kiwi-muted text-xs">{t('notes.generateHint')}</p>
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label={t('materials.chapter')}
          className="h-9 min-w-0 rounded-lg border border-kiwi-border bg-kiwi-surface px-2 text-sm"
          value={chapterId}
          onChange={(e) => setChapterId(e.target.value)}
        >
          <option value="">{t('notes.pickChapter')}</option>
          {chapters.map((c) => (
            <option key={c.id} value={c.id}>
              {c.subjectName ? `${c.subjectName}: ` : ''}
              {c.name}
            </option>
          ))}
        </select>
        <PromptSetSelect kbId={kbId} value={promptSetId} onChange={setPromptSetId} />
        <button
          type="button"
          className={LIGHT_BUTTON}
          disabled={!chapterId || notes.isPending}
          onClick={() => notes.mutate({ chapterId, promptSetId })}
        >
          {t(notes.isPending ? 'notes.generating' : 'notes.generate')}
        </button>
      </div>
      {notes.isSuccess && <p className="text-kiwi-muted text-xs">{t('notes.saved')}</p>}
      {notes.error && (
        <p role="alert" className="text-rose-600 text-xs">
          {failureText(notes.error)}
        </p>
      )}
    </section>
  );
}
