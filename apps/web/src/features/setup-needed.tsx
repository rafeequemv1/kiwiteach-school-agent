import { t } from '../i18n';
import { Logo } from '../ui';

/** Shown when the build has no Supabase settings, instead of a blank page. */
export function SetupNeeded() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-4 px-4">
      <Logo />
      <h1 className="font-semibold text-2xl">{t('setup.title')}</h1>
      <p className="text-stone-700 dark:text-stone-300">{t('setup.body')}</p>
    </main>
  );
}
