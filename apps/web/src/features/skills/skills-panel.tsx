import type { Skill } from '@kiwiteach/shared';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { t } from '../../i18n';
import { STARTER_SKILLS } from '../../i18n/en-skills';
import { DARK_BUTTON, LIGHT_BUTTON } from '../../workspace';
import { failureText } from '../review/errors';
import { SectionHead } from '../settings/box';
import { ConfirmButton } from '../students/confirm-button';
import { SkillCatalog } from './skill-catalog';
import { SkillForm } from './skill-form';
import { SkillBadge, SkillIcon } from './skill-icon';
import { useCreateSkill, useDeleteSkill, useSkills } from './use-skills';

const STARTER_NAMES = new Set(STARTER_SKILLS.map((s) => s.name));
const ROW = 'flex items-start gap-3 px-3 py-3';
const SMALL_DARK =
  'shrink-0 rounded-md bg-zinc-900 px-2.5 py-1.5 font-medium text-[11px] text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200';
const SMALL_LIGHT =
  'shrink-0 rounded-md border border-kiwi-border bg-kiwi-surface px-2.5 py-1.5 font-medium text-[11px] text-kiwi-text-2 hover:bg-kiwi-hover';

/** The old Skills tab: one list of skills, each with an icon, a tag and an action on the right. */
export function SkillsPanel() {
  const skills = useSkills();
  const create = useCreateSkill();
  const remove = useDeleteSkill();
  const [editing, setEditing] = useState<Skill | 'new' | null>(null);
  const list = skills.data?.skills ?? [];
  const have = new Set(list.map((s) => s.name));
  const missing = STARTER_SKILLS.filter((s) => !have.has(s.name));

  const addStarters = async () => {
    for (const s of missing) await create.mutateAsync(s);
  };

  return (
    <div className="grid gap-4">
      <SectionHead
        title={t('wsSettings.nav.skills')}
        subtitle={t('wsSettings.skillsSub')}
        actions={
          <>
            {skills.isSuccess && missing.length > 0 && (
              <button
                type="button"
                className={LIGHT_BUTTON}
                disabled={create.isPending}
                onClick={() => void addStarters()}
              >
                {t('skills.addStarters')}
              </button>
            )}
            <button type="button" className={DARK_BUTTON} onClick={() => setEditing('new')}>
              <Plus aria-hidden="true" className="size-3.5" />
              {t('skills.new')}
            </button>
          </>
        }
      />
      {editing === 'new' && <SkillForm onDone={() => setEditing(null)} />}
      {(create.error || remove.error) && (
        <p
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
        >
          {failureText(create.error ?? remove.error)}
        </p>
      )}
      {skills.isPending ? (
        <p className="text-[12px] text-kiwi-muted">{t('common.loading')}</p>
      ) : skills.isError ? (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(skills.error)}
        </p>
      ) : (
        <>
          {list.length === 0 && <p className="text-[12px] text-kiwi-muted">{t('skills.none')}</p>}
          <ul className="divide-y divide-kiwi-border rounded-lg border border-kiwi-border bg-kiwi-surface">
            {list.map((s) =>
              editing !== 'new' && editing?.id === s.id ? (
                <li key={s.id} className="p-3">
                  <SkillForm skill={s} onDone={() => setEditing(null)} />
                </li>
              ) : (
                <li key={s.id} className={ROW}>
                  <SkillIcon name={s.name} />
                  <SkillText
                    name={s.name}
                    badge={t(
                      STARTER_NAMES.has(s.name)
                        ? 'wsSettings.badge.example'
                        : 'wsSettings.badge.custom',
                    )}
                    text={s.instructions}
                  />
                  <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
                    <button
                      type="button"
                      className={SMALL_LIGHT}
                      aria-label={`${t('skills.editOne')}: ${s.name}`}
                      onClick={() => setEditing(s)}
                    >
                      {t('skills.editOne')}
                    </button>
                    <ConfirmButton
                      danger
                      question={t('skills.deleteConfirm', { name: s.name })}
                      disabled={remove.isPending}
                      onConfirm={() => remove.mutate(s.id)}
                    >
                      {t('skills.deleteOne')}
                    </ConfirmButton>
                  </div>
                </li>
              ),
            )}
            {missing.map((s) => (
              <li key={s.name} className={ROW}>
                <SkillIcon name={s.name} />
                <SkillText
                  name={s.name}
                  badge={t('wsSettings.badge.example')}
                  text={s.instructions}
                />
                <button
                  type="button"
                  className={SMALL_DARK}
                  aria-label={`${t('wsSettings.install')}: ${s.name}`}
                  disabled={create.isPending}
                  onClick={() => create.mutate(s)}
                >
                  {t('wsSettings.install')}
                </button>
              </li>
            ))}
          </ul>
          <SkillCatalog />
        </>
      )}
    </div>
  );
}

function SkillText({ name, badge, text }: { name: string; badge: string; text: string }) {
  return (
    <div className="min-w-0 flex-1">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium text-kiwi-text text-sm">{name}</span>
        <SkillBadge>{badge}</SkillBadge>
      </div>
      <p className="mt-0.5 line-clamp-3 text-[12px] text-kiwi-muted leading-snug">{text}</p>
    </div>
  );
}
