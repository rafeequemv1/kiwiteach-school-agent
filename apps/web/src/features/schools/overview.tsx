import type { ResponseOf, routes } from '@kiwiteach/shared';
import { t } from '../../i18n';
import { CreateSchoolForm } from './create-school-form';
import { SchoolList } from './school-list';

/** Overview: the schools you belong to, and a way to start one. */
export function Overview({ me }: { me: ResponseOf<typeof routes.me> }) {
  return (
    <div className="mx-auto grid w-full max-w-3xl gap-10 px-4 py-8 sm:px-8">
      <section aria-labelledby="schools" className="grid gap-4">
        <div className="grid gap-1">
          <h1 id="schools" className="font-semibold text-2xl tracking-tight">
            {t('home.schools')}
          </h1>
          <p className="text-kiwi-muted text-sm">{t('section.overview.about')}</p>
        </div>
        <SchoolList schools={me.schools} />
      </section>
      <CreateSchoolForm />
    </div>
  );
}
