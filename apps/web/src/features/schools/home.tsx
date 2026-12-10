import { routes } from '@kiwiteach/shared';
import { useQuery } from '@tanstack/react-query';
import { t } from '../../i18n';
import { api } from '../../lib/api';
import { auth } from '../../lib/auth';
import { Logo, QuietButton } from '../../ui';
import { CreateSchoolForm } from './create-school-form';
import { SchoolList } from './school-list';

export function Home() {
  const me = useQuery({ queryKey: ['me'], queryFn: ({ signal }) => api(routes.me, { signal }) });

  return (
    <div className="min-h-dvh">
      <header className="border-stone-200 border-b bg-white dark:border-stone-800 dark:bg-stone-900">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-3">
          <Logo />
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate text-sm text-stone-600 dark:text-stone-400">
              {me.data?.user.email}
            </span>
            <QuietButton type="button" onClick={() => auth().signOut()}>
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
          {me.isPending ? (
            <p role="status">{t('common.loading')}</p>
          ) : me.isError ? (
            <div role="alert" className="grid justify-items-start gap-2">
              <p>{t('home.loadFailed')}</p>
              <QuietButton type="button" onClick={() => me.refetch()}>
                {t('common.retry')}
              </QuietButton>
            </div>
          ) : (
            <SchoolList schools={me.data.schools} />
          )}
        </section>
        <CreateSchoolForm />
      </main>
    </div>
  );
}
