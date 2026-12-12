import { t } from '../../i18n';
import { failureText } from '../review/errors';
import { SkillBadge, SkillIcon } from './skill-icon';
import { useInstallSkill, useSkillCatalog } from './use-skills';

const BUTTON =
  'shrink-0 rounded-md bg-zinc-900 px-2.5 py-1.5 font-medium text-[11px] text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200';

/**
 * Skills KiwiTeach publishes for every teacher (Admin → Skills catalog).
 * Installing one copies it into the teacher's own skills, to edit freely.
 */
export function SkillCatalog() {
  const catalog = useSkillCatalog();
  const install = useInstallSkill();
  const skills = catalog.data?.skills ?? [];
  if (skills.length === 0 && !catalog.error) return null;
  return (
    <section className="grid gap-2">
      <div>
        <h3 className="font-semibold text-kiwi-text text-sm">{t('skills.catalog')}</h3>
        <p className="text-[12px] text-kiwi-muted">{t('skills.catalogHint')}</p>
      </div>
      {(catalog.error || install.error) && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(catalog.error ?? install.error)}
        </p>
      )}
      <ul className="divide-y divide-kiwi-border rounded-lg border border-kiwi-border bg-kiwi-surface">
        {skills.map((s) => (
          <li key={s.id} className="flex items-start gap-3 px-3 py-3">
            <SkillIcon name={s.name} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium text-kiwi-text text-sm">{s.name}</span>
                <SkillBadge>{t('skills.catalog')}</SkillBadge>
              </div>
              {s.description && (
                <p className="mt-0.5 line-clamp-3 text-[12px] text-kiwi-muted leading-snug">
                  {s.description}
                </p>
              )}
            </div>
            {s.installed ? (
              <span className="shrink-0 text-[11px] text-kiwi-muted">{t('skills.installed')}</span>
            ) : (
              <button
                type="button"
                className={BUTTON}
                aria-label={`${t('skills.install')}: ${s.name}`}
                disabled={install.isPending}
                onClick={() => install.mutate(s.id)}
              >
                {t('skills.install')}
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
