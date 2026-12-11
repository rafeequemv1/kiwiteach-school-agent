import type { Blueprint } from '@kiwiteach/shared';
import { useState } from 'react';
import type * as z from 'zod';
import { t } from '../../i18n';
import { Button, QuietButton } from '../../ui';
import { useBlueprintAdmin, useBlueprints } from '../class-tests/use-blueprints';
import { failureText } from '../review/errors';
import { ConfirmButton } from '../students/confirm-button';
import { BlueprintForm } from './blueprint-form';

type Row = z.infer<typeof Blueprint>;

/**
 * Admin → Blueprints: KiwiTeach's exam patterns (the old exam paper
 * profiles), which every school's teachers can start a class test from.
 */
export function AdminBlueprints() {
  const list = useBlueprints();
  const { save, remove } = useBlueprintAdmin();
  const [editing, setEditing] = useState<Row | 'new' | null>(null);

  if (editing) {
    return (
      <BlueprintForm
        initial={editing === 'new' ? null : editing}
        busy={save.isPending}
        error={save.error}
        onCancel={() => {
          save.reset();
          setEditing(null);
        }}
        onSave={(body) =>
          save.mutate(
            { id: editing === 'new' ? null : editing.id, body },
            { onSuccess: () => setEditing(null) },
          )
        }
      />
    );
  }
  return (
    <div className="grid min-w-0 gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="flex-1 text-kiwi-muted text-sm">{t('blueprints.hint')}</p>
        <Button onClick={() => setEditing('new')}>{t('blueprints.new')}</Button>
      </div>
      {list.error && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(list.error)}
        </p>
      )}
      {remove.error && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(remove.error)}
        </p>
      )}
      <ul className="grid gap-2">
        {list.data?.blueprints.map((b) => (
          <li
            key={b.id}
            className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-kiwi-border bg-kiwi-surface p-3"
          >
            <span className="grid min-w-0 flex-1 basis-64">
              <span className="font-medium">{b.name}</span>
              <span className="text-kiwi-muted text-xs">
                {t('blueprints.summary', {
                  count: b.totalQuestions,
                  subjects: b.spec.subjects.map((s) => `${s.subject} ${s.count}`).join(', '),
                })}
              </span>
            </span>
            <QuietButton className="border border-kiwi-border" onClick={() => setEditing(b)}>
              {t('blueprints.edit')}
            </QuietButton>
            <ConfirmButton
              danger
              question={t('blueprints.deleteConfirm', { name: b.name })}
              disabled={remove.isPending}
              onConfirm={() => remove.mutate(b.id)}
            >
              {t('blueprints.delete')}
            </ConfirmButton>
          </li>
        ))}
      </ul>
    </div>
  );
}
