import type { KnowledgeBase } from '@kiwiteach/shared';
import { type FormEvent, useState } from 'react';
import { t } from '../../i18n';
import { DARK_BUTTON, LIGHT_BUTTON } from '../../workspace';
import { failureText } from '../review/errors';
import { BOX, ERROR } from './ui';
import { useCreateBase, useEditBase } from './use-knowledge';

/** Creates a knowledge base, or edits one when `base` is given. */
export function BaseForm({ base, onDone }: { base?: KnowledgeBase; onDone?: () => void }) {
  const create = useCreateBase();
  const edit = useEditBase();
  const [name, setName] = useState(base?.name ?? '');
  const [exam, setExam] = useState(base?.exam ?? '');
  const [description, setDescription] = useState(base?.description ?? '');
  const busy = create.isPending || edit.isPending;
  const error = failureText(create.error ?? edit.error);

  function submit(e: FormEvent) {
    e.preventDefault();
    const body = { name: name.trim(), exam: exam.trim(), description: description.trim() };
    if (base) {
      edit.mutate({ kbId: base.id, body }, { onSuccess: () => onDone?.() });
    } else {
      create.mutate(body, {
        onSuccess: () => {
          setName('');
          setExam('');
          setDescription('');
          onDone?.();
        },
      });
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-2" aria-label={t(base ? 'kb.edit' : 'kb.create')}>
      <div className="flex flex-wrap gap-2">
        <input
          aria-label={t('kb.name')}
          placeholder={t('kb.name')}
          className={`${BOX} w-64 max-w-full`}
          value={name}
          maxLength={120}
          onChange={(e) => setName(e.target.value)}
        />
        <input
          aria-label={t('kb.exam')}
          placeholder={t('kb.examHint')}
          className={`${BOX} w-40 max-w-full`}
          value={exam}
          maxLength={80}
          onChange={(e) => setExam(e.target.value)}
        />
        <input
          aria-label={t('kb.description')}
          placeholder={t('kb.description')}
          className={`${BOX} min-w-48 flex-1`}
          value={description}
          maxLength={1000}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>
      <div className="flex gap-2">
        <button type="submit" className={DARK_BUTTON} disabled={!name.trim() || busy}>
          {t(base ? 'kb.save' : 'kb.create')}
        </button>
        {onDone && base && (
          <button type="button" className={LIGHT_BUTTON} onClick={onDone}>
            {t('common.cancel')}
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className={ERROR}>
          {error}
        </p>
      )}
    </form>
  );
}
