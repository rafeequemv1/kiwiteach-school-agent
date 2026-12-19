import { ArrowRight, ClipboardList, GraduationCap, ListChecks, Play, Timer } from 'lucide-react';
import type React from 'react';
import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { LandingCtaAnchor } from '../../features/landing/LandingCtaButton';
import {
  IISER_PYQ_YEARS,
  type LandingMarketingTab,
  pathForIiserPyqYear,
  pathForMarketingTab,
} from '../../features/landing/marketingRoutes';
import { landingTheme } from '../../features/landing/theme';
import { apiDatabaseAdapter } from '../../services/databaseAdapter';
import { PyqPdfButton } from '../pyq-pages/PyqPdfButton';
import { IISER_PYQ_EXAM, requestPyqTestStart } from '../pyq-pages/pyqExams';
import { IiserHubFacts } from './IiserHubFacts';

interface IiserHubPageProps {
  /** In-app navigation (keeps the SPA from reloading); links still carry real hrefs. */
  onNavigate: (tab: LandingMarketingTab, year?: number | null) => void;
}

const PATTERN = [
  { label: 'Questions', value: '60', hint: 'Multiple choice' },
  { label: 'Time', value: '3 hours', hint: 'One paper' },
  { label: 'Marking', value: '+4 / −1', hint: 'Unanswered: 0' },
  { label: 'Total marks', value: '240', hint: 'Four subjects' },
];

const SUBJECTS = [
  { name: 'Biology', questions: 15 },
  { name: 'Chemistry', questions: 15 },
  { name: 'Mathematics', questions: 15 },
  { name: 'Physics', questions: 15 },
];

/** A link that navigates inside the site on a plain click, and opens normally otherwise. */
function HubLink({
  href,
  onGo,
  className,
  children,
}: {
  href: string;
  onGo: () => void;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <a
      href={href}
      className={className}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        onGo();
        window.scrollTo({ top: 0 });
      }}
    >
      {children}
    </a>
  );
}

/** /iiser: the IISER Aptitude Test hub, with its past papers by year and the exam pattern. */
const IiserHubPage: React.FC<IiserHubPageProps> = ({ onNavigate }) => {
  const [yearCounts, setYearCounts] = useState<Record<number, number> | null>(null);

  useEffect(() => {
    let cancelled = false;
    const first = IISER_PYQ_YEARS[0];
    const last = IISER_PYQ_YEARS[IISER_PYQ_YEARS.length - 1];
    apiDatabaseAdapter.pyq
      .fetchYearCounts(first, last, IISER_PYQ_EXAM.slug)
      .then((counts) => !cancelled && setYearCounts(counts))
      .catch(() => !cancelled && setYearCounts({}));
    return () => {
      cancelled = true;
    };
  }, []);

  const years = Object.entries(yearCounts ?? {})
    .map(([y, n]) => [Number(y), n] as const)
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[0] - a[0]);
  const totalQuestions = years.reduce((sum, [, n]) => sum + n, 0);
  const latestYear = years[0]?.[0] ?? null;
  const pyqHref = pathForMarketingTab('iiser');
  const startHref = latestYear ? pathForIiserPyqYear(latestYear) : pyqHref;
  /** Open the year's past-papers page with its test already started. */
  const startTest = (year: number) => {
    requestPyqTestStart('iiser-iat', year);
    onNavigate('iiser', year);
  };

  return (
    <div className="w-full" data-testid="iiser-hub">
      <section
        className="relative overflow-hidden border-b border-border px-4 pb-12 pt-32 md:px-6 md:pb-16 md:pt-28"
        style={{ background: landingTheme.gradients.testPrepHero }}
      >
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: landingTheme.gradients.neetHeroWash }}
        />
        <div className="relative z-10 mx-auto max-w-5xl text-center">
          <Badge
            variant="outline"
            className="rounded-full border-white/25 bg-white/10 text-[11px] font-semibold uppercase tracking-wider text-indigo-100"
          >
            IISER Aptitude Test
          </Badge>
          <h1 className="mt-6 font-heading text-4xl font-semibold tracking-tight text-white md:text-6xl">
            IAT exam: the IISER Aptitude Test, with past papers
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-white/75 md:text-lg">
            What the IAT is, the official pattern and syllabus, and real IISER Aptitude Test papers
            from 2017 to 2025 as timed tests, with an answer and an explanation for every question.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <LandingCtaAnchor
              variant="white"
              href={startHref}
              className="h-11! px-7! text-base!"
              onClick={(e) => {
                e.preventDefault();
                if (latestYear) startTest(latestYear);
                else onNavigate('iiser');
                window.scrollTo({ top: 0 });
              }}
            >
              Start test
              <ArrowRight className="size-4" aria-hidden />
            </LandingCtaAnchor>
            <HubLink
              href={pyqHref}
              onGo={() => onNavigate('iiser')}
              className="inline-flex h-11 items-center rounded-full border border-white/25 bg-white/10 px-6 text-sm font-semibold text-white no-underline hover:bg-white/15"
            >
              All past papers
            </HubLink>
          </div>
          {totalQuestions > 0 ? (
            <p className="mt-4 text-xs font-medium text-white/60">
              {years.length} years · {totalQuestions.toLocaleString('en-IN')} questions with answers
            </p>
          ) : null}
        </div>
      </section>

      <IiserHubFacts />

      <section className="px-4 py-10 md:px-6 md:py-14">
        <div className="mx-auto grid max-w-6xl gap-4 md:grid-cols-3">
          <HubCard
            icon={<ClipboardList className="size-5" aria-hidden />}
            title="Past papers"
            text="IISER Aptitude Test papers from 2017 to 2025. The first 10 questions of each paper are open to everyone."
            href={pyqHref}
            cta="Open past papers"
            onGo={() => onNavigate('iiser')}
          />
          <HubCard
            icon={<Timer className="size-5" aria-hidden />}
            title="Timed like the exam"
            text="Three minutes a question, +4 for a right answer and −1 for a wrong one, with a score at the end."
            href={startHref}
            cta="Start the latest paper"
            onGo={() => (latestYear ? startTest(latestYear) : onNavigate('iiser'))}
          />
          <HubCard
            icon={<ListChecks className="size-5" aria-hidden />}
            title="Checked answers"
            text="2023 to 2025 follow IISER's official answer key; older papers were solved twice on their own. Where a question was faulty, its explanation says how the answer was settled."
            href={pyqHref}
            cta="See the papers"
            onGo={() => onNavigate('iiser')}
          />
        </div>
      </section>

      <section id="iiser-papers" className="bg-muted/30 px-4 py-10 md:px-6 md:py-14">
        <div className="mx-auto max-w-6xl">
          <div className="mb-6 flex items-end justify-between gap-3">
            <div>
              <h2 className="font-heading text-2xl font-semibold tracking-tight text-foreground">
                IISER IAT past papers
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">Pick a year and start the test.</p>
            </div>
            <HubLink
              href={pyqHref}
              onGo={() => onNavigate('iiser')}
              className="shrink-0 text-sm font-semibold text-zinc-900 no-underline hover:underline"
            >
              View all
            </HubLink>
          </div>
          {yearCounts === null ? (
            <p className="text-sm text-muted-foreground">Loading papers…</p>
          ) : years.length === 0 ? (
            <p className="text-sm text-muted-foreground">Past papers are being added.</p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {years.map(([year, count]) => (
                <div
                  key={year}
                  className="flex flex-col rounded-2xl border border-zinc-200 bg-white p-4 transition-shadow hover:shadow-md"
                >
                  <HubLink
                    href={pathForIiserPyqYear(year)}
                    onGo={() => startTest(year)}
                    className="block no-underline"
                  >
                    <span className="block font-heading text-2xl font-semibold text-zinc-900">
                      {year}
                    </span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {count} questions
                    </span>
                  </HubLink>
                  <div className="mt-3 flex gap-2">
                    <HubLink
                      href={pathForIiserPyqYear(year)}
                      onGo={() => startTest(year)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-zinc-900 px-3 py-2 text-xs font-semibold text-white no-underline transition-colors hover:bg-zinc-700"
                    >
                      <Play className="size-3" aria-hidden />
                      Start test
                    </HubLink>
                    <PyqPdfButton
                      examSlug="iiser-iat"
                      examName="IISER IAT"
                      year={year}
                      className="px-3"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="px-4 py-10 md:px-6 md:py-14">
        <div className="mx-auto max-w-3xl">
          <h2 className="flex items-center gap-2 font-heading text-2xl font-semibold tracking-tight text-foreground">
            <GraduationCap className="size-6" aria-hidden />
            IAT exam pattern
          </h2>
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {PATTERN.map((p) => (
              <div key={p.label} className="rounded-2xl border border-zinc-200 bg-white p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {p.label}
                </p>
                <p className="mt-1 font-heading text-xl font-semibold text-zinc-900">{p.value}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{p.hint}</p>
              </div>
            ))}
          </div>
          <table className="mt-5 w-full overflow-hidden rounded-2xl border border-zinc-200 text-sm">
            <thead className="bg-zinc-50 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-2 font-medium">Subject</th>
                <th className="px-4 py-2 text-right font-medium">Questions</th>
                <th className="px-4 py-2 text-right font-medium">Marks</th>
              </tr>
            </thead>
            <tbody>
              {SUBJECTS.map((s) => (
                <tr key={s.name} className="border-t border-zinc-100">
                  <td className="px-4 py-2 font-medium text-zinc-900">{s.name}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{s.questions}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{s.questions * 4}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-xs text-muted-foreground">
            From the official IAT 2026 Information Brochure (IISER Joint Admissions Committee). The
            IAT 2027 brochure is not out yet; see the{' '}
            <a href="/iiser/exam-pattern" className="underline">
              full exam pattern
            </a>{' '}
            and the{' '}
            <a href="/iiser/syllabus" className="underline">
              syllabus
            </a>
            .
          </p>
        </div>
      </section>
    </div>
  );
};

function HubCard({
  icon,
  title,
  text,
  href,
  cta,
  onGo,
}: {
  icon: React.ReactNode;
  title: string;
  text: string;
  href: string;
  cta: string;
  onGo: () => void;
}) {
  return (
    <HubLink
      href={href}
      onGo={onGo}
      className="group flex flex-col rounded-2xl border border-zinc-200 bg-white p-5 no-underline transition-shadow hover:shadow-md"
    >
      <span className="flex size-10 items-center justify-center rounded-xl bg-zinc-100 text-zinc-900">
        {icon}
      </span>
      <span className="mt-4 font-heading text-lg font-semibold text-zinc-900">{title}</span>
      <span className="mt-1 flex-1 text-sm text-muted-foreground">{text}</span>
      <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-zinc-900">
        {cta}
        <ArrowRight
          className="size-4 transition-transform group-hover:translate-x-0.5"
          aria-hidden
        />
      </span>
    </HubLink>
  );
}

export default IiserHubPage;
