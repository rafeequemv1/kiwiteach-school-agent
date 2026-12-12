import type { RefQuestion } from '@kiwiteach/shared';
import { useState } from 'react';
import { t } from '../../../i18n';
import { DARK_BUTTON, LIGHT_BUTTON } from '../../../workspace';
import { failureText } from '../../review/errors';
import { MathText } from '../math';
import { ChapterField } from './chapter-field';
import { fieldsOf, RefEditor, type RefFields } from './ref-editor';
import {
  useRefDelete,
  useRefDraft,
  useRefEdit,
  useRefImport,
  useRefPromote,
} from './use-references';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
type Mode = 'view' | 'edit' | 'promote';

/** One reference question with its actions: edit, promote, draft a similar one, delete. */
export function RefCard({ question: q }: { question: RefQuestion }) {
  const [mode, setMode] = useState<Mode>('view');
  const edit = useRefEdit();
  const remove = useRefDelete();
  const draft = useRefDraft();
  const saveDraft = useRefImport();
  const [draftSaved, setDraftSaved] = useState(false);

  function saveEdit(f: RefFields) {
    edit.mutate({ id: q.id, body: f }, { onSuccess: () => setMode('view') });
  }

  function keepDraft(f: RefFields) {
    saveDraft.mutate(
      {
        input: {
          format: 'draft',
          sourceName: '',
          paper: {
            exam: f.exam,
            year: f.year,
            paperCode: '',
            subjectName: f.subjectName,
            chapterId: f.chapterId,
          },
          rows: [
            {
              questionText: f.questionText,
              options: f.options,
              correctIndex: f.correctIndex,
              explanation: f.explanation,
              difficulty: f.difficulty,
              type: f.type,
              topic: f.topic,
              imageUrl: f.imageUrl,
            },
          ],
        },
        onProgress: () => {},
      },
      {
        onSuccess: () => {
          draft.reset();
          setDraftSaved(true);
        },
      },
    );
  }

  if (mode === 'edit') {
    return (
      <RefEditor
        initial={fieldsOf(q)}
        kbId={q.kbId}
        heading={t('refs.editing')}
        saving={edit.isPending}
        error={failureText(edit.error)}
        onSave={saveEdit}
        onCancel={() => setMode('view')}
      />
    );
  }

  const meta = [q.exam, q.year, q.paperCode, q.subjectName, q.chapterName, q.topic]
    .filter(Boolean)
    .join(' · ');
  const error = failureText(remove.error ?? draft.error);
  return (
    <article className="grid gap-2 rounded-md border border-kiwi-border bg-kiwi-surface p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2 text-kiwi-muted text-xs">
        {q.sourceNumber && <span>Q{q.sourceNumber}</span>}
        <span>{meta || t('refs.untagged')}</span>
        {q.promotedQuestionId && (
          <span className="rounded bg-emerald-100 px-1.5 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200">
            {t('refs.inBank')}
          </span>
        )}
        <span className="ml-auto flex flex-wrap gap-1">
          <button type="button" className={LIGHT_BUTTON} onClick={() => setMode('edit')}>
            {t('refs.edit')}
          </button>
          {!q.promotedQuestionId && (
            <button type="button" className={LIGHT_BUTTON} onClick={() => setMode('promote')}>
              {t('refs.promote')}
            </button>
          )}
          <button
            type="button"
            className={LIGHT_BUTTON}
            disabled={draft.isPending}
            onClick={() => {
              setDraftSaved(false);
              draft.mutate(q.id);
            }}
          >
            {draft.isPending ? t('refs.drafting') : t('refs.draftSimilar')}
          </button>
          <button
            type="button"
            className={`${LIGHT_BUTTON} text-rose-600`}
            disabled={remove.isPending}
            onClick={() => window.confirm(t('refs.confirmDelete')) && remove.mutate(q.id)}
          >
            {t('refs.delete')}
          </button>
        </span>
      </div>
      <MathText text={q.questionText} />
      {q.imageUrl && (
        // The app's CSP loads no outside pictures, so the figure opens in its own tab.
        <a
          className="justify-self-start text-brand-600 text-xs underline"
          href={q.imageUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          {t('refs.figure')}
        </a>
      )}
      <ol className="grid gap-1 sm:grid-cols-2">
        {q.options.map((o, i) => (
          <li
            key={LETTERS[i]}
            className={
              i === q.correctIndex ? 'font-medium text-emerald-700 dark:text-emerald-300' : ''
            }
          >
            ({LETTERS[i]}) <MathText text={o} className="inline" />
          </li>
        ))}
      </ol>
      {mode === 'promote' && <Promote question={q} onDone={() => setMode('view')} />}
      {error && (
        <p role="alert" className="text-rose-600 text-xs">
          {error}
        </p>
      )}
      {draftSaved && (
        <p className="text-emerald-700 text-xs dark:text-emerald-300">{t('refs.draftSaved')}</p>
      )}
      {draft.data && (
        <RefEditor
          initial={{
            ...fieldsOf(q),
            ...draft.data.draft,
            year: null,
            imageUrl: null,
            difficulty: q.difficulty,
          }}
          kbId={q.kbId}
          heading={t('refs.draftHeading')}
          saving={saveDraft.isPending}
          error={failureText(saveDraft.error)}
          onSave={keepDraft}
          onCancel={() => draft.reset()}
        />
      )}
    </article>
  );
}

function Promote({ question: q, onDone }: { question: RefQuestion; onDone: () => void }) {
  const promote = useRefPromote();
  const [chapterId, setChapterId] = useState(q.chapterId ?? '');
  return (
    <div className="grid gap-2 rounded-md bg-kiwi-hover p-3">
      <p className="text-kiwi-text-2 text-xs">{t('refs.promoteHint')}</p>
      <ChapterField
        kbId={q.kbId}
        value={chapterId}
        onChange={setChapterId}
        noneLabel={t('refs.pickChapter')}
      />
      {promote.error && (
        <p role="alert" className="text-rose-600 text-xs">
          {failureText(promote.error)}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          className={DARK_BUTTON}
          disabled={!chapterId || promote.isPending}
          onClick={() => promote.mutate({ id: q.id, chapterId }, { onSuccess: onDone })}
        >
          {t('refs.promoteConfirm')}
        </button>
        <button type="button" className={LIGHT_BUTTON} onClick={onDone}>
          {t('refs.cancel')}
        </button>
      </div>
    </div>
  );
}
