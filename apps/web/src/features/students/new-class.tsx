import { Plus } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { t } from '../../i18n';
import { DARK_BUTTON } from '../../workspace';
import { failureText } from '../review/errors';
import { useCreateClass } from './use-students';

/** "New class" under the class filter: opens a small name form, then selects the new class. */
export function NewClass({
  schoolId,
  onCreated,
}: {
  schoolId: string;
  onCreated: (classId: string) => void;
}) {
  const create = useCreateClass(schoolId);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');

  function submit(e: FormEvent) {
    e.preventDefault();
    create.mutate(name, {
      onSuccess: (data) => {
        setName('');
        setAdding(false);
        onCreated(data.class.id);
      },
    });
  }

  if (!adding) {
    return (
      <button
        type="button"
        className="mt-2 inline-flex items-center gap-1 font-medium text-kiwi-text-2 text-xs hover:text-kiwi-text"
        onClick={() => setAdding(true)}
      >
        <Plus aria-hidden="true" className="size-3.5" />
        {t('students.newClass')}
      </button>
    );
  }
  return (
    <form
      onSubmit={submit}
      className="mt-2 grid gap-2 rounded-md border border-kiwi-border bg-kiwi-surface-muted p-2"
    >
      <label className="grid gap-1 font-medium text-kiwi-muted text-xs">
        {t('students.className')}
        <input
          // biome-ignore lint/a11y/noAutofocus: opened by the button just pressed
          autoFocus
          required
          maxLength={100}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t('students.classPlaceholder')}
          className="h-8 rounded-md border border-kiwi-border bg-kiwi-surface px-2 font-normal text-kiwi-text text-sm shadow-sm outline-none focus:border-kiwi-border-strong"
        />
      </label>
      {create.error && (
        <p role="alert" className="text-kiwi-danger text-xs">
          {failureText(create.error)}
        </p>
      )}
      <div className="flex gap-2">
        <button type="submit" className={DARK_BUTTON} disabled={create.isPending}>
          {t('students.addClass')}
        </button>
        <button
          type="button"
          className="rounded-md px-3 text-kiwi-muted text-xs hover:bg-kiwi-hover"
          onClick={() => setAdding(false)}
        >
          {t('common.cancel')}
        </button>
      </div>
    </form>
  );
}
