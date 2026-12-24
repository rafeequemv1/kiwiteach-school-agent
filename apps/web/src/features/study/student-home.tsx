import { APP_PATH, EXAM_DAYS, type ResponseOf, type routes } from '@kiwiteach/shared';
import {
  BookOpenCheck,
  CalendarDays,
  FileClock,
  Layers,
  type LucideIcon,
  Timer,
} from 'lucide-react';
import { t } from '../../i18n';
import { useAssignedExams } from '../online-tests/use-online-tests';
import { AppLink, Heading, ResultRow, timeText } from './bits';
import { StatTiles } from './stat-tiles';
import {
  attendHref,
  chaptersToRedo,
  daysToExam,
  doneCount,
  nextTest,
  onlyOtherExams,
  paperMinutes,
  RESULTS_PATH,
  subjectName,
  submitted,
} from './study-model';
import { CARD, START_QUIET, type StudyData, StudyPage } from './study-page';

type Me = ResponseOf<typeof routes.me>;
const RECENT = 4;
const TEACHER_TESTS = `${APP_PATH}/online-tests`;

/** A student's home: the next test, how they are doing, and every kind of practice. */
export function StudentHome({ me }: { me: Me }) {
  const name = me.user.displayName?.trim().split(/\s+/)[0];
  return (
    <StudyPage title={name ? t('study.hello', { name }) : t('study.helloPlain')}>
      {(data) => <Home data={data} />}
    </StudyPage>
  );
}

function Home({ data }: { data: StudyData }) {
  const { exam, progress, catalog, status } = data;
  const mine = progress.attempts.filter((a) => a.exam === exam);
  const recent = submitted(mine).slice(0, RECENT);
  const redo = chaptersToRedo(catalog, status);
  return (
    <>
      {onlyOtherExams(progress.exams) && (
        <p className="text-kiwi-muted text-sm">
          {t('study.otherExams', {
            exams: progress.exams.map((id) => id.toUpperCase()).join(', '),
          })}
        </p>
      )}
      <FromTeacher />
      <NextTest data={data} />
      <StatTiles attempts={mine} />
      <Practise data={data} />
      {redo.length > 0 && (
        <section className="grid gap-3">
          <div className="grid gap-0.5">
            <h2 className="font-semibold text-base">{t('study.redo')}</h2>
            <p className="text-kiwi-muted text-sm">{t('study.redoHint')}</p>
          </div>
          <ul className={`${CARD} divide-y divide-kiwi-border`}>
            {redo.map((test) => (
              <li key={test.slug} className="flex items-center gap-3 px-4 py-3">
                <span className="grid min-w-0 flex-1 gap-0.5">
                  <span className="font-medium text-sm">{test.name}</span>
                  <span className="text-kiwi-muted text-xs">{subjectName(test.subject)}</span>
                </span>
                <a href={attendHref(exam, { test: test.slug }, 'home')} className={START_QUIET}>
                  {t('study.again')}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      {recent.length > 0 && (
        <section className="grid gap-3">
          <Heading title={t('study.recent')} to={RESULTS_PATH} />
          <ul className={`${CARD} divide-y divide-kiwi-border`}>
            {recent.map((a) => (
              <ResultRow key={a.id} attempt={a} />
            ))}
          </ul>
        </section>
      )}
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-kiwi-muted text-sm">
        {t('study.haveCode')} <AppLink to={TEACHER_TESTS}>{t('study.enterCode')}</AppLink>
      </p>
    </>
  );
}

/** The one thing to do now, with the days left to the exam beside it. */
function NextTest({ data }: { data: StudyData }) {
  const { exam, catalog, status, progress } = data;
  const next = nextTest(catalog, status);
  const left = daysToExam(exam, progress.targetYear);
  const day = EXAM_DAYS[exam];
  const first = status.size === 0;
  const examName = t(`study.exam.${exam}`);
  const card =
    next?.kind === 'mock'
      ? {
          title: next.mock.title,
          questions: next.mock.questionCount,
          minutes: next.mock.minutes,
          href: attendHref(exam, { test: next.mock.slug }, 'home'),
        }
      : next && {
          title: `${examName} ${next.paper.year}`,
          questions: next.paper.questionCount,
          minutes: paperMinutes(exam, next.paper.questionCount),
          href: attendHref(exam, { year: next.paper.year }, 'home'),
        };
  if (!card && !left) return null;
  return (
    <section className="grid overflow-hidden rounded-2xl bg-brand-700 text-white sm:grid-cols-[minmax(0,1fr)_auto]">
      {card && (
        <div className="grid content-start gap-4 p-5 sm:p-7">
          <div className="grid gap-1">
            <p className="font-medium text-sm text-white/80">
              {t(first ? 'study.nextFirst' : 'study.next')}
            </p>
            <h2 className="font-semibold text-2xl tracking-tight">{card.title}</h2>
            <p className="text-sm text-white/80">
              {t('study.meta', { questions: card.questions, time: timeText(card.minutes) })}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <a
              href={card.href}
              className="inline-flex items-center rounded-lg bg-white px-5 py-2.5 font-semibold text-brand-700 text-sm hover:bg-white/90 focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2"
            >
              {t('study.start')}
            </a>
            <AppLink
              to={`${APP_PATH}/mock-tests`}
              className="rounded font-semibold text-sm text-white underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-white"
            >
              {t('study.allMocks')}
            </AppLink>
          </div>
        </div>
      )}
      {left && (
        <a
          href={day.page}
          className="flex items-center gap-3 bg-black/15 px-5 py-3 hover:bg-black/20 focus-visible:outline-2 focus-visible:outline-white focus-visible:-outline-offset-4 sm:w-60 sm:flex-col sm:items-start sm:justify-center sm:gap-1 sm:p-7"
        >
          <CalendarDays aria-hidden="true" className="size-5 shrink-0" />
          <span className="grid gap-0.5">
            <span className="font-semibold">
              {left.days === 0
                ? t('study.today', { exam: examName, year: left.year })
                : t(left.days === 1 ? 'study.dayLeft' : 'study.daysLeft', {
                    days: left.days,
                    exam: examName,
                    year: left.year,
                  })}
            </span>
            <span className="text-white/80 text-xs">
              {t(day.official ? 'study.dateSet' : 'study.dateExpected', {
                date: new Date(`${day.date}T00:00:00`).toLocaleDateString('en-IN', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                }),
              })}
            </span>
          </span>
        </a>
      )}
    </section>
  );
}

function Practise({ data: { catalog, status } }: { data: StudyData }) {
  const years = catalog.papers.map((p) => p.year);
  const slugs = (list: readonly { slug: string }[]) => list.map((x) => x.slug);
  const cards: {
    to: string;
    icon: LucideIcon;
    title: string;
    hint: string;
    done: number;
    total: number;
  }[] = [
    {
      to: 'mock-tests',
      icon: Timer,
      title: t('study.card.mocks'),
      hint: t('study.card.mocksHint'),
      done: doneCount(status, 'mock', slugs(catalog.mocks)),
      total: catalog.mocks.length,
    },
    {
      to: 'past-papers',
      icon: FileClock,
      title: t('study.card.papers'),
      hint: t('study.card.papersHint', { from: years.at(-1) ?? '', to: years[0] ?? '' }),
      done: doneCount(status, 'pyq', years),
      total: years.length,
    },
    {
      to: 'chapter-tests',
      icon: BookOpenCheck,
      title: t('study.card.chapters'),
      hint: t('study.card.chaptersHint'),
      done: doneCount(status, 'test', slugs(catalog.chapterTests)),
      total: catalog.chapterTests.length,
    },
    {
      to: 'mock-tests',
      icon: Layers,
      title: t('study.card.subjects'),
      hint: t('study.card.subjectsHint'),
      done: doneCount(status, 'test', slugs(catalog.subjectTests)),
      total: catalog.subjectTests.length,
    },
  ];
  return (
    <section className="grid gap-3">
      <h2 className="font-semibold text-base">{t('study.practise')}</h2>
      <ul className="grid gap-3 sm:grid-cols-2">
        {cards
          .filter((c) => c.total > 0)
          .map((c) => (
            <li key={c.title}>
              <AppLink
                to={`${APP_PATH}/${c.to}`}
                className={`${CARD} grid h-full grid-cols-[auto_minmax(0,1fr)] gap-x-3.5 gap-y-3 p-4 hover:border-kiwi-border-strong hover:shadow-sm focus-visible:outline-2 focus-visible:outline-brand-600`}
              >
                <c.icon
                  aria-hidden="true"
                  className="mt-0.5 size-5 text-brand-600 dark:text-brand-500"
                />
                <span className="grid gap-0.5">
                  <span className="font-semibold">{c.title}</span>
                  <span className="text-kiwi-muted text-sm">{c.hint}</span>
                </span>
                <span className="col-span-2 grid gap-1.5">
                  <span
                    aria-hidden="true"
                    className="h-1.5 overflow-hidden rounded-full bg-kiwi-surface-muted"
                  >
                    <span
                      className="block h-full rounded-full bg-brand-600"
                      style={{ width: `${(c.done / c.total) * 100}%` }}
                    />
                  </span>
                  <span className="text-kiwi-muted text-xs tabular-nums">
                    {t('study.done', { done: c.done, total: c.total })}
                  </span>
                </span>
              </AppLink>
            </li>
          ))}
      </ul>
    </section>
  );
}

/** Tests a teacher has set for their class; most students have none. */
function FromTeacher() {
  const assigned = useAssignedExams();
  if (!assigned.data?.exams.length) return null;
  return (
    <section className="grid gap-3">
      <Heading title={t('study.fromTeacher')} to={TEACHER_TESTS} />
      <ul className={`${CARD} divide-y divide-kiwi-border`}>
        {assigned.data.exams.slice(0, 3).map((exam) => (
          <li key={exam.id} className="flex items-center gap-3 px-4 py-3">
            <span className="grid min-w-0 flex-1 gap-0.5">
              <span className="font-medium text-sm">{exam.name}</span>
              <span className="text-kiwi-muted text-xs">
                {t('take.by', { school: exam.schoolName })}
              </span>
            </span>
            <AppLink to={`${TEACHER_TESTS}/${exam.code}`} className={START_QUIET}>
              {t('take.open')}
            </AppLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
