import { type FormEvent, useState } from 'react';
import { t } from '../../i18n';
import { DARK_BUTTON, LIGHT_BUTTON } from '../../workspace';
import { ConfirmDelete } from '../admin/admin-kit';
import { failureText } from '../review/errors';
import { PromptSetEditor } from './prompt-set-editor';
import { BOX, ERROR, MUTED } from './ui';
import { usePromptSetActions, usePromptSets } from './use-knowledge';

/**
 * Generation prompt sets (the old kb_prompt_sets): named sets of prompt
 * sections for AI questions and notes, for one collection or all, each
 * drafted, published and versioned.
 */
export function PromptSetsPanel({ kbId }: { kbId: string }) {
  const sets = usePromptSets(kbId);
  const { create, remove } = usePromptSetActions();
  const [openId, setOpenId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<{ id: string; name: string } | null>(null);
  const [name, setName] = useState('');
  const [shared, setShared] = useState(false);
  const open = sets.data?.sets.find((s) => s.id === openId);
  if (open && sets.data) {
    return (
      <PromptSetEditor
        key={open.id}
        set={open}
        defaults={sets.data.defaults}
        maxChars={sets.data.maxChars}
        onBack={() => setOpenId(null)}
      />
    );
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    create.mutate(
      { name: name.trim(), kbId: shared ? null : kbId },
      {
        onSuccess: ({ set }) => {
          setName('');
          setOpenId(set.id);
        },
      },
    );
  }
  return (
    <div className="grid gap-3">
      <p className={MUTED}>{t('prompts.about')}</p>
      <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
        <input
          aria-label={t('prompts.name')}
          placeholder={t('prompts.name')}
          className={`${BOX} w-64 max-w-full`}
          value={name}
          maxLength={100}
          onChange={(e) => setName(e.target.value)}
        />
        <label className="flex items-center gap-1.5 text-sm">
          <input type="checkbox" checked={shared} onChange={(e) => setShared(e.target.checked)} />
          {t('prompts.allCollections')}
        </label>
        <button type="submit" className={DARK_BUTTON} disabled={!name.trim() || create.isPending}>
          {t('prompts.create')}
        </button>
      </form>
      {(create.error || remove.error) && (
        <p className={ERROR}>{failureText(create.error ?? remove.error)}</p>
      )}
      {sets.isPending && <p className={MUTED}>{t('common.loading')}</p>}
      {sets.data?.sets.length === 0 && <p className={MUTED}>{t('prompts.none')}</p>}
      <ul className="grid gap-2">
        {sets.data?.sets.map((s) => (
          <li
            key={s.id}
            className="flex flex-wrap items-center gap-2 rounded-lg border border-kiwi-border p-2.5"
          >
            <span className="min-w-0 flex-1 truncate font-medium text-sm">
              {s.name}
              <span className="ml-2 text-kiwi-muted text-xs">
                {s.kbId ? t('prompts.thisCollection') : t('prompts.allCollections')}
                {' · '}
                {s.published
                  ? t('prompts.publishedVersion', { version: s.published.version })
                  : t('prompts.unpublished')}
                {s.draft && ` · ${t('prompts.draftVersion', { version: s.draft.version })}`}
              </span>
            </span>
            <button type="button" className={LIGHT_BUTTON} onClick={() => setOpenId(s.id)}>
              {t('prompts.edit')}
            </button>
            <button
              type="button"
              className={`${LIGHT_BUTTON} text-rose-600`}
              disabled={remove.isPending}
              onClick={() => {
                remove.reset();
                setDeleting({ id: s.id, name: s.name });
              }}
            >
              {t('kb.delete')}
            </button>
          </li>
        ))}
      </ul>
      {deleting && (
        <ConfirmDelete
          name={deleting.name}
          kind={t('adminUi.kind.promptSet')}
          busy={remove.isPending}
          error={failureText(remove.error)}
          onClose={() => setDeleting(null)}
          onConfirm={() => remove.mutate(deleting.id, { onSuccess: () => setDeleting(null) })}
        />
      )}
    </div>
  );
}
