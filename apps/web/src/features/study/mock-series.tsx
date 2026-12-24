import { t } from '../../i18n';
import { StartLink, StatusText, timeText } from './bits';
import { PdfLink } from './past-papers';
import { attendHref, percentOf, statusOf, subjectName } from './study-model';
import { CARD, type StudyData } from './study-page';

/**
 * The exam's full mock series: a named series with its price tag, then its
 * tests. A paid series will be a second one of these.
 */
export function MockSeries({ data: { exam, catalog, status } }: { data: StudyData }) {
  return (
    <section className="grid gap-3">
      <div className="grid gap-0.5">
        <h2 className="flex flex-wrap items-center gap-2 font-semibold text-base">
          {t(`study.mocks.series.${exam}`)}
          <span className="rounded-md bg-emerald-600/10 px-1.5 py-0.5 font-semibold text-emerald-800 text-xs dark:text-emerald-300">
            {t('study.free')}
          </span>
        </h2>
        <p className="max-w-2xl text-kiwi-muted text-sm">{t(`study.mocks.series.${exam}.about`)}</p>
      </div>
      <ul className={`${CARD} divide-y divide-kiwi-border`}>
        {catalog.mocks.map((m) => {
          const mine = statusOf(status, 'mock', m.slug);
          return (
            <li key={m.slug} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3">
              <span className="grid min-w-0 flex-1 basis-52 gap-0.5">
                <span className="font-medium">{m.title}</span>
                <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-kiwi-muted text-xs">
                  {t('study.metaShort', { questions: m.questionCount, time: timeText(m.minutes) })}
                  <StatusText status={mine} />
                </span>
              </span>
              <span className="flex gap-2">
                {m.pdf && <PdfLink href={m.pdf} title={m.title} />}
                <StartLink
                  href={attendHref(exam, { test: m.slug }, 'mock-tests')}
                  title={m.title}
                  status={mine}
                />
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Tests of one subject across its chapters: a row a subject, a numbered link a test. */
export function SubjectTests({ data: { exam, catalog, status } }: { data: StudyData }) {
  const subjects = [...new Set(catalog.subjectTests.map((x) => x.subject))];
  const sample = catalog.subjectTests[0];
  if (!sample) return null;
  return (
    <section className="grid gap-3">
      <div className="grid gap-0.5">
        <h2 className="font-semibold text-base">{t('study.subjects.title')}</h2>
        <p className="text-kiwi-muted text-sm">
          {t('study.metaShort', {
            questions: sample.questionCount,
            time: timeText(sample.minutes),
          })}
        </p>
      </div>
      <ul className={`${CARD} divide-y divide-kiwi-border`}>
        {subjects.map((subject) => (
          <li key={subject} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
            <h3 className="basis-28 font-medium">{subjectName(subject)}</h3>
            <ol className="flex flex-wrap gap-2">
              {catalog.subjectTests
                .filter((x) => x.subject === subject)
                .map((x, i) => {
                  const { best } = statusOf(status, 'test', x.slug);
                  return (
                    <li key={x.slug}>
                      <a
                        href={attendHref(exam, { test: x.slug }, 'mock-tests')}
                        aria-label={t('study.startOf', { title: x.title })}
                        className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-kiwi-border-strong px-3 font-semibold text-sm hover:bg-kiwi-hover focus-visible:outline-2 focus-visible:outline-brand-600"
                      >
                        {i + 1}
                        {best && (
                          <span className="font-medium text-emerald-700 text-xs tabular-nums dark:text-emerald-400">
                            {t('study.percent', { percent: percentOf(best) })}
                          </span>
                        )}
                      </a>
                    </li>
                  );
                })}
            </ol>
          </li>
        ))}
      </ul>
    </section>
  );
}
