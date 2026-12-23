import {
  ONBOARDING_CLASSES,
  ONBOARDING_EXAMS,
  ONBOARDING_SUBJECTS,
  type OnboardingAnswer,
  routes,
} from '@kiwiteach/shared';
import { useQuery } from '@tanstack/react-query';
import { t } from '../../i18n';
import { api } from '../../lib/api';
import { failureText } from '../review/errors';
import { accountDate } from './admin-account';
import { AdminLoading, Chip, EmptyState, PANEL } from './admin-kit';
import { BarList, ChartCard } from './question-db/bars';

type Counts = { id: string; count: number }[];

/** Admin > Onboarding: what people told us when they joined. */
export function AdminOnboarding() {
  const report = useQuery({
    queryKey: ['admin-onboarding'],
    queryFn: ({ signal }) => api(routes.onboardingReport, { signal }),
  });
  if (report.isPending) return <AdminLoading>{t('common.loading')}</AdminLoading>;
  if (report.isError) {
    return (
      <p role="alert" className="text-kiwi-danger text-sm">
        {failureText(report.error)}
      </p>
    );
  }
  const r = report.data;
  const tiles = [
    { label: t('onboarding.admin.answered'), value: r.answered },
    { label: t('onboarding.admin.students'), value: r.students },
    { label: t('onboarding.admin.teachers'), value: r.teachers },
    { label: t('onboarding.admin.skipped'), value: r.skipped },
    { label: t('onboarding.admin.waiting'), value: r.waiting },
  ];
  const of = (counts: Counts, id: string) => counts.find((c) => c.id === id)?.count ?? 0;
  return (
    <div className="grid min-w-0 gap-4">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {tiles.map((tile) => (
          <div key={tile.label} className={`${PANEL} grid content-start gap-1 p-4`}>
            <dt className="text-kiwi-muted text-xs">{tile.label}</dt>
            <dd className="font-semibold text-2xl text-kiwi-text">
              {tile.value.toLocaleString('en-IN')}
            </dd>
          </div>
        ))}
      </dl>
      <div className="grid gap-4 md:grid-cols-2">
        <ChartCard title={t('onboarding.admin.exams')} note={t('onboarding.admin.overlap')}>
          <BarList
            of={r.students}
            bars={ONBOARDING_EXAMS.map((id) => ({
              id,
              label: t(`onboarding.exam.${id}`),
              count: of(r.exams, id),
            }))}
          />
        </ChartCard>
        <ChartCard title={t('onboarding.admin.years')}>
          {r.years.length === 0 ? (
            <p className="text-kiwi-muted text-sm">{t('onboarding.admin.none')}</p>
          ) : (
            <BarList
              bars={r.years.map((y) => ({
                id: y.id,
                label: y.id === 'none' ? t('onboarding.notSure') : y.id,
                count: y.count,
              }))}
            />
          )}
        </ChartCard>
        <ChartCard title={t('onboarding.admin.classes')} note={t('onboarding.admin.overlap')}>
          <BarList
            of={r.teachers}
            bars={ONBOARDING_CLASSES.map((id) => ({
              id,
              label: t(`onboarding.class.${id}`),
              count: of(r.classes, id),
            }))}
          />
        </ChartCard>
        <ChartCard title={t('onboarding.admin.subjects')} note={t('onboarding.admin.overlap')}>
          <BarList
            of={r.teachers}
            bars={ONBOARDING_SUBJECTS.map((id) => ({
              id,
              label: t(`onboarding.subject.${id}`),
              count: of(r.subjects, id),
            }))}
          />
        </ChartCard>
      </div>
      <h2 className="font-semibold text-kiwi-text text-sm">{t('onboarding.admin.latest')}</h2>
      {r.latest.length === 0 && <EmptyState>{t('onboarding.admin.none')}</EmptyState>}
      <ul className="grid gap-2">
        {r.latest.map((a) => (
          <li
            key={a.userId}
            className={`${PANEL} grid items-center gap-2 p-3 text-xs md:grid-cols-[1.6fr_0.7fr_2fr_0.7fr]`}
          >
            <span className="grid min-w-0">
              <span className="truncate font-semibold text-kiwi-text text-sm">
                {a.displayName ?? t('adminUi.unnamed')}
              </span>
              <span className="truncate text-kiwi-muted">{a.email}</span>
            </span>
            <span>
              <Chip>{t(`people.type.${a.accountType ?? 'unset'}`)}</Chip>
            </span>
            <span className="text-kiwi-text">{answerText(a)}</span>
            <span className="text-kiwi-muted">{accountDate(a.answeredAt)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** "NEET, JEE · 2027" or "Class 11, Class 12 · Physics". */
function answerText(a: OnboardingAnswer): string {
  if (a.skipped) return t('onboarding.admin.skippedOne');
  const parts =
    a.accountType === 'teacher'
      ? [
          a.classes.map((id) => t(`onboarding.class.${id}`)),
          a.subjects.map((id) => t(`onboarding.subject.${id}`)),
        ]
      : [
          a.exams.map((id) => t(`onboarding.exam.${id}`)),
          [a.targetYear === null ? t('onboarding.notSure') : String(a.targetYear)],
        ];
  return parts.map((p) => p.join(', ')).join(' · ');
}
