import type { StudyAttempt } from '@kiwiteach/shared';
import { t } from '../../i18n';
import { AppLink, dayText, ResultRow } from './bits';
import { StatTiles } from './stat-tiles';
import { percentOf, submitted } from './study-model';
import { CARD, StudyPage } from './study-page';

const TREND = 12;
const LINES = [100, 50, 0];

/** Every test taken for the exam on show, with the score over time. */
export function MyResults() {
  return (
    <StudyPage title={t('section.results')}>
      {({ exam, progress }) => {
        const mine = progress.attempts.filter((a) => a.exam === exam);
        if (mine.length === 0) {
          return (
            <div
              className={`${CARD} grid justify-items-center gap-3 border-dashed p-10 text-center`}
            >
              <p className="text-kiwi-muted text-sm">{t('study.results.none')}</p>
              <AppLink to="/app/mock-tests">{t('study.allMocks')}</AppLink>
            </div>
          );
        }
        return (
          <>
            <StatTiles attempts={mine} />
            <Trend attempts={submitted(mine).slice(0, TREND).reverse()} />
            <ul className={`${CARD} divide-y divide-kiwi-border`}>
              {mine.map((a) => (
                <ResultRow key={a.id} attempt={a} />
              ))}
            </ul>
          </>
        );
      }}
    </StudyPage>
  );
}

/** A bar a test, oldest first; the list below it holds the same numbers. */
function Trend({ attempts }: { attempts: StudyAttempt[] }) {
  if (attempts.length < 2) return null;
  return (
    <figure className={`${CARD} grid gap-4 p-4`}>
      <figcaption className="grid gap-0.5">
        <span className="font-semibold text-sm">
          {t('study.results.trend', { count: attempts.length })}
        </span>
        <span className="text-kiwi-muted text-xs">{t('study.results.trendHint')}</span>
      </figcaption>
      <div className="relative ml-9 h-36">
        {LINES.map((n) => (
          <span
            key={n}
            aria-hidden="true"
            className="absolute inset-x-0 border-kiwi-border border-t"
            style={{ bottom: `${n}%` }}
          >
            <span className="-translate-y-1/2 absolute -left-9 w-7 text-right text-[11px] text-kiwi-muted tabular-nums">
              {t('study.percent', { percent: n })}
            </span>
          </span>
        ))}
        <ul className="absolute inset-0 flex items-end gap-0.5">
          {attempts.map((a) => {
            const percent = percentOf(a);
            const text = t('study.results.point', {
              title: a.title,
              percent,
              date: dayText(a.submittedAt ?? a.startedAt),
            });
            return (
              <li
                key={a.id}
                title={text}
                className="group flex h-full flex-1 items-end justify-center"
              >
                <span className="sr-only">{text}</span>
                <span
                  aria-hidden="true"
                  className="w-full max-w-6 rounded-t bg-brand-600 group-hover:bg-brand-700 dark:bg-brand-500"
                  style={{ height: `max(${percent}%, 2px)` }}
                />
              </li>
            );
          })}
        </ul>
      </div>
    </figure>
  );
}
