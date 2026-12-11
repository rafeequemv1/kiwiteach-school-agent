import { Trash2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { t } from '../../i18n';
import { Field } from '../../ui';
import { DARK_BUTTON } from '../../workspace';
import { failureText } from '../review/errors';
import { SectionHead } from '../settings/box';
import { useAddMemory, useDeleteMemory, useMemories } from './use-skills';

/** The old Memory tab's layout, holding the new app's memory notes. */
export function MemoryPanel() {
  const memories = useMemories();
  const add = useAddMemory();
  const remove = useDeleteMemory();
  const [note, setNote] = useState('');
  const list = memories.data?.memories ?? [];
  const failure = add.error ?? remove.error ?? memories.error;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (note.trim()) add.mutate(note.trim(), { onSuccess: () => setNote('') });
  };

  return (
    <div className="grid gap-4">
      <SectionHead title={t('wsSettings.nav.memory')} subtitle={t('wsSettings.memorySub')} />
      {failure && (
        <p
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
        >
          {failureText(failure)}
        </p>
      )}
      <div className="rounded-xl border border-kiwi-border bg-kiwi-surface p-4 shadow-sm">
        <p className="font-semibold text-kiwi-text text-sm">{t('wsSettings.notesTitle')}</p>
        <p className="mt-1 text-[12px] text-kiwi-muted leading-relaxed">{t('skills.memoryHint')}</p>
        <form onSubmit={submit} className="mt-3 flex flex-wrap items-end gap-2">
          <div className="min-w-0 flex-1 basis-60">
            <Field
              label={t('skills.note')}
              maxLength={300}
              autoComplete="off"
              value={note}
              onChange={(e) => {
                setNote(e.target.value);
                add.reset();
              }}
            />
          </div>
          <button
            type="submit"
            className={`${DARK_BUTTON} h-11`}
            disabled={add.isPending || !note.trim()}
          >
            {t('skills.remember')}
          </button>
        </form>
        {memories.isPending ? (
          <p className="mt-3 text-[12px] text-kiwi-muted">{t('common.loading')}</p>
        ) : list.length === 0 ? (
          <p className="mt-3 text-[12px] text-kiwi-muted">{t('skills.memoryNone')}</p>
        ) : (
          <ul className="mt-3 divide-y divide-kiwi-border rounded-lg border border-kiwi-border text-sm">
            {list.map((m) => (
              <li key={m.id} className="flex items-center gap-3 px-3 py-2">
                <span className="min-w-0 flex-1 break-words text-kiwi-text">{m.content}</span>
                <button
                  type="button"
                  aria-label={t('skills.forgetFor', { note: m.content })}
                  disabled={remove.isPending}
                  onClick={() => remove.mutate(m.id)}
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-red-200 bg-kiwi-surface px-2.5 font-medium text-[12px] text-red-700 hover:bg-red-50 disabled:opacity-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950"
                >
                  <Trash2 aria-hidden="true" className="size-3.5" />
                  {t('skills.forget')}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
