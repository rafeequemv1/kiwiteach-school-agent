import { APP_PATH, type ResponseOf, type routes } from '@kiwiteach/shared';
import {
  BarChart3,
  CalendarClock,
  ClipboardList,
  Cloud,
  FileEdit,
  FileText,
  GraduationCap,
  type LucideIcon,
  MonitorPlay,
  Printer,
  Users,
} from 'lucide-react';
import { type MessageKey, t } from '../../i18n';
import { PAGE, PageHeader, Panel } from '../../workspace';
import { usePath } from '../shell/route';
import { staffSchools } from '../students/school-picker';
import { BankUsage } from './bank-usage';
import { CreateSchoolForm } from './create-school-form';
import { SchoolList } from './school-list';
import { type OverviewClass, useOverviewData } from './use-overview';

type Me = ResponseOf<typeof routes.me>;

const SECTION_LABEL = 'mb-3 font-semibold text-[11px] text-kiwi-faint uppercase tracking-wider';

const GO_TO: { path: string; label: MessageKey; sub: MessageKey; icon: LucideIcon }[] = [
  {
    path: 'paper-tests',
    label: 'ws.overview.go.classTests',
    sub: 'ws.overview.go.classTests.sub',
    icon: FileText,
  },
  {
    path: 'online-exams',
    label: 'ws.overview.go.online',
    sub: 'ws.overview.go.online.sub',
    icon: MonitorPlay,
  },
  {
    path: 'students',
    label: 'ws.overview.go.students',
    sub: 'ws.overview.go.students.sub',
    icon: Users,
  },
  {
    path: 'reports',
    label: 'ws.overview.go.reports',
    sub: 'ws.overview.go.reports.sub',
    icon: BarChart3,
  },
];

/** Overview: the old teacher overview — activity counts, schools and classes, shortcuts. */
export function Overview({ me }: { me: Me }) {
  const [, navigate] = usePath();
  const schools = staffSchools(me);
  const { classes, classesBySchool, stats } = useOverviewData(schools);

  const tiles: { label: MessageKey; sub: MessageKey; value: number | null; icon: LucideIcon }[] = [
    {
      label: 'ws.overview.tile.tests',
      sub: 'ws.overview.tile.tests.sub',
      value: stats.total,
      icon: ClipboardList,
    },
    {
      label: 'ws.overview.tile.classTests',
      sub: 'ws.overview.tile.classTests.sub',
      value: stats.paper,
      icon: Printer,
    },
    {
      label: 'ws.overview.tile.online',
      sub: 'ws.overview.tile.online.sub',
      value: stats.online,
      icon: Cloud,
    },
    {
      label: 'ws.overview.tile.scheduled',
      sub: 'ws.overview.tile.scheduled.sub',
      value: stats.scheduled,
      icon: CalendarClock,
    },
    {
      label: 'ws.overview.tile.drafts',
      sub: 'ws.overview.tile.drafts.sub',
      value: stats.draft,
      icon: FileEdit,
    },
    {
      label: 'ws.overview.tile.students',
      sub: 'ws.overview.tile.students.sub',
      value: stats.students,
      icon: GraduationCap,
    },
  ];

  return (
    <div className={PAGE}>
      <PageHeader
        title={t('section.overview')}
        subtitle={
          me.user.email ? (
            <span>
              {t('ws.overview.signedInAs')}{' '}
              <span className="font-medium text-kiwi-text-2">{me.user.email}</span>
            </span>
          ) : (
            t('ws.overview.glance')
          )
        }
      />

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6">
        <div className="mx-auto flex max-w-5xl flex-col gap-8">
          <section aria-labelledby="overview-activity">
            <h2 id="overview-activity" className={SECTION_LABEL}>
              {t('ws.overview.activity')}
            </h2>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {tiles.map(({ label, sub, value, icon: Icon }) => (
                <li
                  key={label}
                  className="rounded-2xl border border-kiwi-border bg-kiwi-surface p-4 shadow-sm transition-shadow hover:shadow-md"
                >
                  <div className="mb-2 flex items-center gap-2 text-kiwi-faint">
                    <Icon aria-hidden="true" className="size-[18px]" strokeWidth={1.75} />
                    <span className="font-semibold text-[10px] text-kiwi-muted uppercase tracking-wide">
                      {t(label)}
                    </span>
                  </div>
                  <p className="font-semibold text-2xl text-kiwi-text tabular-nums tracking-tight">
                    {value ?? '—'}
                  </p>
                  <p className="mt-0.5 text-[11px] text-kiwi-faint">{t(sub)}</p>
                </li>
              ))}
            </ul>
          </section>

          {schools.map((s) => (
            <BankUsage
              key={s.id}
              schoolId={s.id}
              title={
                schools.length > 1 ? t('usage.titleSchool', { school: s.name }) : t('usage.title')
              }
            />
          ))}

          <section className="grid items-start gap-6 lg:grid-cols-2">
            <Panel title={t('ws.overview.organizations')}>
              <SchoolList schools={me.schools} classCounts={classesBySchool} />
              <div className={me.schools.length > 0 ? 'border-kiwi-border border-t' : ''}>
                <CreateSchoolForm />
              </div>
            </Panel>
            <Panel title={t('ws.overview.classes')}>
              <ClassList classes={classes} />
            </Panel>
          </section>

          <nav aria-labelledby="overview-goto">
            <h2 id="overview-goto" className={SECTION_LABEL}>
              {t('ws.overview.goTo')}
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {GO_TO.map(({ path, label, sub, icon: Icon }) => (
                <button
                  key={path}
                  type="button"
                  onClick={() => navigate(`${APP_PATH}/${path}`)}
                  className="group flex flex-col items-start gap-2 rounded-2xl border border-kiwi-border bg-kiwi-surface p-4 text-left shadow-sm transition-all hover:bg-kiwi-hover"
                >
                  <span className="flex size-10 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm transition-transform group-hover:scale-105">
                    <Icon aria-hidden="true" className="size-[22px]" />
                  </span>
                  <span className="font-semibold text-kiwi-text">{t(label)}</span>
                  <span className="text-[12px] text-kiwi-muted">{t(sub)}</span>
                </button>
              ))}
            </div>
          </nav>
        </div>
      </div>
    </div>
  );
}

function ClassList({ classes }: { classes: OverviewClass[] }) {
  if (classes.length === 0) {
    return <p className="p-4 text-kiwi-muted text-sm">{t('ws.overview.noClasses')}</p>;
  }
  return (
    <ul className="max-h-[min(50vh,320px)] divide-y divide-kiwi-border overflow-y-auto">
      {classes.map((c) => (
        <li key={c.id} className="flex items-center justify-between gap-2 px-4 py-2.5">
          <span className="truncate font-medium text-kiwi-text">{c.name}</span>
          <span className="shrink-0 rounded-full border border-kiwi-border bg-kiwi-surface-muted px-2 py-0.5 font-medium text-[11px] text-kiwi-text-2">
            {c.schoolName}
          </span>
        </li>
      ))}
    </ul>
  );
}
