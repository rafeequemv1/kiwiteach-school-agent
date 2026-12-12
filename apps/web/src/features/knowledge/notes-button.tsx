import { useState } from 'react';
import { t } from '../../i18n';
import { LIGHT_BUTTON } from '../../workspace';
import { failureText } from '../review/errors';
import { PromptSetSelect } from './prompt-set-select';
import { ERROR, MUTED } from './ui';
import { useGenerateNotes } from './use-knowledge';

/** "Generate notes with AI": saves the chapter's notes as a study material. */
export function NotesButton({ kbId, chapterId }: { kbId: string; chapterId: string }) {
  const notes = useGenerateNotes();
  const [promptSetId, setPromptSetId] = useState<string | null>(null);
  return (
    <div className="grid gap-2 border-kiwi-border border-t pt-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className={LIGHT_BUTTON}
          disabled={notes.isPending}
          onClick={() => notes.mutate({ chapterId, promptSetId })}
        >
          {t(notes.isPending ? 'notes.generating' : 'notes.generate')}
        </button>
        <PromptSetSelect kbId={kbId} value={promptSetId} onChange={setPromptSetId} />
      </div>
      {notes.isSuccess && <p className={MUTED}>{t('notes.saved')}</p>}
      {notes.error && (
        <p role="alert" className={ERROR}>
          {failureText(notes.error)}
        </p>
      )}
    </div>
  );
}
