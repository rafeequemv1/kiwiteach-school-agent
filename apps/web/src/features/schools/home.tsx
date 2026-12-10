import { type ResponseOf, routes } from '@kiwiteach/shared';
import { useState } from 'react';
import { t } from '../../i18n';
import { api } from '../../lib/api';
import { Logo, QuietButton } from '../../ui';
import { useResetSession } from '../auth/use-me';
import { CreateSchoolForm } from './create-school-form';
import { SchoolList } from './school-list';

export function Home({ me }: { me: ResponseOf<typeof routes.me> }) {
  const resetSession = useResetSession();
  const [signingOut, setSigningOut] = useState(false);

  async function signOut() {
    setSigningOut(true);
    await api(routes.signOut).catch(() => undefined);
    await resetSession();
  }

  return (
    <div className="min-h-dvh">
      <header className="border-stone-200 border-b bg-white dark:border-stone-800 dark:bg-stone-900">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-3">
          <Logo />
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate text-sm text-stone-600 dark:text-stone-400">
              {me.user.email}
            </span>
            <QuietButton type="button" onClick={signOut} disabled={signingOut}>
              {t('home.signOut')}
            </QuietButton>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-3xl gap-10 px-4 py-8">
        <section aria-labelledby="schools" className="grid gap-4">
          <h1 id="schools" className="font-semibold text-2xl">
            {t('home.schools')}
          </h1>
          <SchoolList schools={me.schools} />
        </section>
        <CreateSchoolForm />
      </main>
    </div>
  );
}
