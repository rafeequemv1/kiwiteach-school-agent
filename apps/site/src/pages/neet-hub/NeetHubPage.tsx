import {
  ArrowRight,
  BookOpen,
  ClipboardList,
  FileText,
  GraduationCap,
  Play,
  Timer,
} from 'lucide-react';
import type React from 'react';
import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { fetchPublishedPosts } from '../../features/blog/blogApi';
import type { BlogPost } from '../../features/blog/types';
import { LandingCtaAnchor } from '../../features/landing/LandingCtaButton';
import {
  type LandingMarketingTab,
  pathForMarketingTab,
  pathForNeetPyqYear,
} from '../../features/landing/marketingRoutes';
import { landingTheme } from '../../features/landing/theme';
import { apiDatabaseAdapter } from '../../services/databaseAdapter';
import { PyqPdfButton } from '../pyq-pages/PyqPdfButton';
import { requestPyqTestStart } from '../pyq-pages/pyqExams';

interface NeetHubPageProps {
  /** In-app navigation (keeps the SPA from reloading); links still carry real hrefs. */
  onNavigate: (tab: LandingMarketingTab, year?: number | null, blogSlug?: string | null) => void;
}

const PATTERN = [
  { label: 'Questions', value: '180', hint: 'All compulsory' },
  { label: 'Time', value: '3 hours', hint: 'Pen and paper' },
  { label: 'Marking', value: '+4 / −1', hint: 'Unanswered: 0' },
  { label: 'Total marks', value: '720', hint: 'Physics, Chemistry, Biology' },
];

const SUBJECTS = [
  { name: 'Physics', questions: 45 },
  { name: 'Chemistry', questions: 45 },
  { name: 'Botany', questions: 45 },
  { name: 'Zoology', questions: 45 },
];

/** A NEET-related article: its title, category or keywords mention NEET. */
function isNeetPost(post: BlogPost): boolean {
  return /\bneet\b/i.test(`${post.title} ${post.category} ${post.keywords ?? ''}`);
}

/**
 * A link that navigates inside the site on a plain click, and opens normally otherwise;
 * without `onGo` (a page the server writes) it is a plain link.
 */
/** The NEET guide pages (served by the API worker), linked from the hub. */
const GUIDES = [
  { href: '/neet/what-is-neet', label: 'What is NEET' },
  { href: '/neet/syllabus', label: 'Syllabus by unit' },
  { href: '/neet/exam-pattern', label: 'Exam pattern' },
  { href: '/neet/chapter-weightage', label: 'Chapter-wise weightage' },
  { href: '/neet/most-repeated-topics', label: 'Most repeated topics' },
  { href: '/neet/preparation-strategy', label: 'Preparation strategy' },
  { href: '/neet/best-books', label: 'Best books (NCERT)' },
  { href: '/neet/biology-diagram-questions', label: 'Biology diagram questions' },
  { href: '/neet/deleted-syllabus', label: 'Deleted syllabus' },
  { href: '/neet/cutoff', label: 'Cutoff' },
  { href: '/neet/exam-date', label: 'Exam date 2027' },
  { href: '/neet/exam-centres', label: 'Exam centres' },
  { href: '/neet/eligibility', label: 'Eligibility' },
  { href: '/neet/courses-after-neet', label: 'Courses after NEET' },
  { href: '/hi/neet/what-is-neet', label: 'NEET क्या है (हिंदी)' },
];

function HubLink({
  href,
  onGo,
  className,
  children,
}: {
  href: string;
  onGo?: () => void;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <a
      href={href}
      className={className}
      onClick={(e) => {
        if (!onGo || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        onGo();
        window.scrollTo({ top: 0 });
      }}
    >
      {children}
    </a>
  );
}

const NeetHubPage: React.FC<NeetHubPageProps> = ({ onNavigate }) => {
  const [yearCounts, setYearCounts] = useState<Record<number, number> | null>(null);
  const [posts, setPosts] = useState<BlogPost[]>([]);

  useEffect(() => {
    let cancelled = false;
    apiDatabaseAdapter.pyq
      .fetchYearCounts(2012, 2026)
      .then((counts) => !cancelled && setYearCounts(counts))
      .catch(() => !cancelled && setYearCounts({}));
    fetchPublishedPosts()
      .then((all) => !cancelled && setPosts(all.filter(isNeetPost).slice(0, 3)))
      .catch(() => undefined);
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
  const pyqHref = pathForMarketingTab('neet');
  const startHref = latestYear ? pathForNeetPyqYear(latestYear) : pyqHref;
  /** Open the year's past-papers page with its test already started. */
  const startTest = (year: number) => {
    requestPyqTestStart('neet', year);
    onNavigate('neet', year);
  };

  return (
    <div className="w-full" data-testid="neet-hub">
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
            NEET UG
          </Badge>
          <h1 className="mt-6 font-heading text-4xl font-semibold tracking-tight text-white md:text-6xl">
            Everything for NEET, in one place
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-white/75 md:text-lg">
            Attend real NEET past papers as timed online tests, take mock tests, and read what
            matters for the exam.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <LandingCtaAnchor
              variant="white"
              href={startHref}
              className="h-11! px-7! text-base!"
              onClick={(e) => {
                e.preventDefault();
                if (latestYear) startTest(latestYear);
                else onNavigate('neet');
                window.scrollTo({ top: 0 });
              }}
            >
              Start test
              <ArrowRight className="size-4" aria-hidden />
            </LandingCtaAnchor>
            <HubLink
              href={pyqHref}
              onGo={() => onNavigate('neet')}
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

      <section className="px-4 py-10 md:px-6 md:py-14">
        <div className="mx-auto grid max-w-6xl gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <HubCard
            icon={<ClipboardList className="size-5" aria-hidden />}
            title="Past papers"
            text="Every NEET paper from 2012 to 2026, timed like the real exam. The first 10 questions are open to everyone."
            href={pyqHref}
            cta="Open past papers"
            onGo={() => onNavigate('neet')}
          />
          <HubCard
            icon={<Timer className="size-5" aria-hidden />}
            title="Mock tests"
            text="Five full NEET mocks: 180 real NEET questions each, 3 hours, +4 / −1, with explanations."
            href={pathForMarketingTab('mock-tests')}
            cta="See mock tests"
            onGo={() => onNavigate('mock-tests')}
          />
          <HubCard
            icon={<FileText className="size-5" aria-hidden />}
            title="Question bank"
            text="NEET questions one at a time, each with the answer, an explanation and its NCERT section."
            href="/neet/questions"
            cta="Browse questions"
          />
          <HubCard
            icon={<BookOpen className="size-5" aria-hidden />}
            title="Articles"
            text="Exam updates, chapter tips and study plans for NEET."
            href={pathForMarketingTab('blog')}
            cta="Read articles"
            onGo={() => onNavigate('blog')}
          />
        </div>
      </section>

      <section id="neet-papers" className="bg-muted/30 px-4 py-10 md:px-6 md:py-14">
        <div className="mx-auto max-w-6xl">
          <div className="mb-6 flex items-end justify-between gap-3">
            <div>
              <h2 className="font-heading text-2xl font-semibold tracking-tight text-foreground">
                NEET past papers
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">Pick a year and start the test.</p>
            </div>
            <HubLink
              href={pyqHref}
              onGo={() => onNavigate('neet')}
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
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {years.map(([year, count]) => (
                <div
                  key={year}
                  className="flex flex-col rounded-2xl border border-zinc-200 bg-white p-4 transition-shadow hover:shadow-md"
                >
                  <HubLink
                    href={pathForNeetPyqYear(year)}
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
                      href={pathForNeetPyqYear(year)}
                      onGo={() => startTest(year)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-zinc-900 px-3 py-2 text-xs font-semibold text-white no-underline transition-colors hover:bg-zinc-700"
                    >
                      <Play className="size-3" aria-hidden />
                      Start test
                    </HubLink>
                    <PyqPdfButton examSlug="neet" examName="NEET" year={year} className="px-3" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="px-4 py-10 md:px-6 md:py-14">
        <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-2">
          <div>
            <h2 className="flex items-center gap-2 font-heading text-2xl font-semibold tracking-tight text-foreground">
              <GraduationCap className="size-6" aria-hidden />
              NEET exam pattern
            </h2>
            <div className="mt-5 grid grid-cols-2 gap-3">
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
              Pattern of NEET UG 2025 and 2026, set by the National Testing Agency. Check the
              official information bulletin for the year you sit the exam.
            </p>
          </div>

          <div>
            <h2 className="flex items-center gap-2 font-heading text-2xl font-semibold tracking-tight text-foreground">
              <FileText className="size-6" aria-hidden />
              NEET guides
            </h2>
            <ul className="mt-5 grid gap-2 text-sm sm:grid-cols-2">
              {GUIDES.map((g) => (
                <li key={g.href}>
                  <a
                    href={g.href}
                    className="block rounded-xl border border-zinc-200 bg-white px-4 py-2.5 font-medium text-zinc-900 no-underline hover:shadow-md"
                  >
                    {g.label}
                  </a>
                </li>
              ))}
            </ul>
            <h2 className="mt-10 flex items-center gap-2 font-heading text-2xl font-semibold tracking-tight text-foreground">
              <FileText className="size-6" aria-hidden />
              Latest NEET articles
            </h2>
            {posts.length === 0 ? (
              <div className="mt-5 rounded-2xl border border-dashed border-zinc-300 bg-white p-6 text-sm text-muted-foreground">
                New NEET articles are on the way. Meanwhile, the past papers are the best place to
                start.
              </div>
            ) : (
              <ul className="mt-5 grid gap-3">
                {posts.map((post) => (
                  <li key={post.slug}>
                    <HubLink
                      href={`/blog/${post.slug}`}
                      onGo={() => onNavigate('blog-post', null, post.slug)}
                      className="block rounded-2xl border border-zinc-200 bg-white p-4 no-underline hover:shadow-md"
                    >
                      <span className="block font-semibold text-zinc-900">{post.title}</span>
                      {post.excerpt ? (
                        <span className="mt-1 line-clamp-2 block text-sm text-muted-foreground">
                          {post.excerpt}
                        </span>
                      ) : null}
                    </HubLink>
                  </li>
                ))}
              </ul>
            )}
          </div>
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
  onGo?: () => void;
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

export default NeetHubPage;
