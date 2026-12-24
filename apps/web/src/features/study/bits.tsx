import type { StudyAttempt } from '@kiwiteach/shared';
import { ArrowRight, Check } from 'lucide-react';
import type { ReactNode } from 'react';
import { t } from '../../i18n';
import { usePath } from '../shell/route';
import { percentOf, type TestStatus } from './study-model';
import { START, START_QUIET, TEXT_LINK } from './study-page';

/** "3 hours", "45 min" or "1 h 15 min". */
export function timeText(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = Math.round(minutes % 60);
  if (hours === 0) return t('study.minutes', { minutes: rest });
  if (rest === 0 && hours > 1) return t('study.hours', { hours });
  return t('study.hoursMinutes', { hours, minutes: rest });
}

export const dayText = (seconds: number) =>
  new Date(seconds * 1000).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

/** A link within the app that does not reload the page. */
export function AppLink({
  to,
  className = TEXT_LINK,
  children,
}: {
  to: string;
  className?: string;
  children: ReactNode;
}) {
  const [, navigate] = usePath();
  return (
    <a
      href={to}
      className={className}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        navigate(to);
      }}
    >
      {children}
    </a>
  );
}

/** Start test, or Take again once it has been submitted. The test has its own full page. */
export function StartLink({
  href,
  title,
  status,
}: {
  href: string;
  title: string;
  status: TestStatus;
}) {
  const again = status.last !== null;
  return (
    <a
      href={href}
      aria-label={t(again ? 'study.againOf' : 'study.startOf', { title })}
      className={again ? START_QUIET : START}
    >
      {t(again ? 'study.again' : 'study.start')}
    </a>
  );
}

/** Their best score on a test, or that it is still to do. */
export function StatusText({ status }: { status: TestStatus }) {
  if (!status.best) return <span className="text-kiwi-muted text-xs">{t('study.notTaken')}</span>;
  return (
    <span className="inline-flex items-center gap-1 font-medium text-emerald-700 text-xs tabular-nums dark:text-emerald-400">
      <Check aria-hidden="true" className="size-3.5" />
      {t('study.best', { score: status.best.score ?? 0, max: status.best.maxScore ?? 0 })}
    </span>
  );
}

export function Heading({ title, to }: { title: string; to?: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="font-semibold text-base">{title}</h2>
      {to && (
        <AppLink to={to} className={`${TEXT_LINK} inline-flex items-center gap-1`}>
          {t('study.seeAll')}
          <ArrowRight aria-hidden="true" className="size-3.5" />
          <span className="sr-only">: {title}</span>
        </AppLink>
      )}
    </div>
  );
}

/** One finished or abandoned test in a list. */
export function ResultRow({ attempt: a, action }: { attempt: StudyAttempt; action?: ReactNode }) {
  const done = a.submittedAt !== null && a.score !== null;
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3">
      <span className="grid min-w-0 flex-1 basis-48 gap-0.5">
        <span className="font-medium text-sm">{a.title}</span>
        <span className="text-kiwi-muted text-xs">
          {dayText(a.submittedAt ?? a.startedAt)}
          {done && a.durationSeconds !== null && a.durationSeconds >= 60 && (
            <> · {timeText(Math.round(a.durationSeconds / 60))}</>
          )}
        </span>
      </span>
      {done ? (
        <span className="grid justify-items-end gap-0.5 tabular-nums">
          <span className="font-semibold text-sm">
            {t('study.results.score', { score: a.score ?? 0, max: a.maxScore ?? 0 })}{' '}
            <span className="font-normal text-kiwi-muted">
              ({t('study.percent', { percent: percentOf(a) })})
            </span>
          </span>
          <span className="text-kiwi-muted text-xs">
            {t('study.results.counts', {
              correct: a.correct ?? 0,
              wrong: a.wrong ?? 0,
              blank: a.questionCount - (a.correct ?? 0) - (a.wrong ?? 0),
            })}
          </span>
        </span>
      ) : (
        <span className="text-kiwi-muted text-xs">{t('study.results.leftOn')}</span>
      )}
      {action}
    </li>
  );
}
