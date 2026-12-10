import { ArrowUpRight } from 'lucide-react';
import { t } from '../../i18n';
import { SectionIcon } from './icons';
import type { Section } from './sections';

/** A section of the old app that has not moved to the new platform yet. */
export function ComingSoon({ section }: { section: Section }) {
  return (
    <div className="mx-auto grid w-full max-w-2xl content-start gap-6 px-4 py-10 sm:px-8 sm:py-16">
      <div className="flex size-12 items-center justify-center rounded-2xl border border-kiwi-border bg-kiwi-surface text-brand-600 shadow-sm dark:text-brand-500">
        <SectionIcon name={section.icon} className="size-6" />
      </div>
      <div className="grid gap-2">
        <p className="w-fit rounded-full bg-kiwi-active px-2.5 py-0.5 font-semibold text-[11px] text-brand-700 uppercase tracking-wide dark:text-white">
          {t('comingSoon.badge')}
        </p>
        <h1 className="font-semibold text-2xl tracking-tight">{t(section.title)}</h1>
        <p className="text-kiwi-text-2">{t(section.description)}</p>
      </div>
      <p className="rounded-xl border border-kiwi-border bg-kiwi-surface p-4 text-[14px] text-kiwi-muted leading-relaxed">
        {t('comingSoon.body')}
      </p>
      {section.availableNow && (
        <div className="grid gap-2">
          <h2 className="font-medium text-[13px] text-kiwi-muted">
            {t('comingSoon.availableNow')}
          </h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {section.availableNow.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  className="flex items-center justify-between gap-3 rounded-xl border border-kiwi-border bg-kiwi-surface px-4 py-3 font-medium text-[14px] hover:border-kiwi-border-strong hover:bg-kiwi-hover"
                >
                  {t(link.label)}
                  <ArrowUpRight aria-hidden="true" className="size-4 shrink-0 text-kiwi-muted" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
