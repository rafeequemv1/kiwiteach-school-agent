import type { PlatformSkill } from '@kiwiteach/shared';
import { useState } from 'react';
import { t } from '../../i18n';
import { STARTER_SKILLS } from '../../i18n/en-skills';
import { Button, QuietButton } from '../../ui';
import { failureText } from '../review/errors';
import { ConfirmButton } from '../students/confirm-button';
import { Panel } from './lab-ui';
import { PlatformSkillForm } from './platform-skill-form';
import { usePlatformSkillAdmin, usePlatformSkills } from './use-labs';

/**
 * Admin → Skills catalog: platform AI chat skills every teacher can install
 * from their Skills settings, beside the chat's built-in formats and the
 * starter skills teachers are offered.
 */
export function SkillsCatalog() {
  const list = usePlatformSkills();
  const { save, remove } = usePlatformSkillAdmin();
  const [editing, setEditing] = useState<PlatformSkill | 'new' | null>(null);

  if (editing) {
    return (
      <PlatformSkillForm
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
  const skills = list.data?.skills ?? [];
  return (
    <div className="grid min-w-0 gap-5">
      <div className="flex flex-wrap items-center gap-2">
        <p className="flex-1 basis-64 text-kiwi-muted text-sm">{t('catalog.intro')}</p>
        <Button onClick={() => setEditing('new')}>{t('catalog.new')}</Button>
      </div>
      {(list.error || remove.error) && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(list.error ?? remove.error)}
        </p>
      )}
      <Panel title={t('catalog.platform')}>
        {list.data && skills.length === 0 && (
          <p className="text-kiwi-muted text-sm">{t('catalog.none')}</p>
        )}
        <ul className="grid gap-2">
          {skills.map((s) => (
            <li
              key={s.id}
              className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-kiwi-border p-3"
            >
              <span className="grid min-w-0 flex-1 basis-64">
                <span className="font-medium">
                  {s.name}
                  {!s.enabled && (
                    <span className="ml-2 rounded bg-kiwi-surface-muted px-1.5 py-0.5 text-kiwi-muted text-xs">
                      {t('catalog.disabled')}
                    </span>
                  )}
                </span>
                <span className="text-kiwi-muted text-xs">
                  {[s.description, t('catalog.toolCount', { count: s.tools.length })]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </span>
              <QuietButton className="border border-kiwi-border" onClick={() => setEditing(s)}>
                {t('catalog.edit')}
              </QuietButton>
              <ConfirmButton
                danger
                question={t('catalog.deleteConfirm', { name: s.name })}
                disabled={remove.isPending}
                onConfirm={() => remove.mutate(s.id)}
              >
                {t('catalog.delete')}
              </ConfirmButton>
            </li>
          ))}
        </ul>
      </Panel>
      <Panel title={t('catalog.builtIn')}>
        <ul className="grid gap-2">
          {list.data?.builtIns.map((b) => (
            <li key={b.key} className="rounded-xl border border-kiwi-border p-3">
              <details>
                <summary className="cursor-pointer font-medium font-mono text-sm">{b.key}</summary>
                <p className="mt-2 whitespace-pre-wrap text-kiwi-muted text-xs">{b.instructions}</p>
              </details>
            </li>
          ))}
        </ul>
      </Panel>
      <Panel title={t('catalog.starters')}>
        <ul className="grid gap-2">
          {STARTER_SKILLS.map((s) => (
            <li key={s.name} className="rounded-xl border border-kiwi-border p-3">
              <p className="font-medium text-sm">{s.name}</p>
              <p className="text-kiwi-muted text-xs">{s.instructions}</p>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
