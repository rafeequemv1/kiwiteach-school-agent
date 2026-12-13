import type React from 'react';
import { lazy, Suspense, useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { getAbsoluteSiteUrl } from '../../seo/siteConfig';
import {
  pathForTool,
  TOOLS,
  TOOLS_HUB,
  type ToolSlug,
  toolBySlug,
  toolSlugFromPath,
} from './catalog';
import { ToolLink } from './ui/ToolShell';

const PAGES: Record<
  ToolSlug,
  React.LazyExoticComponent<
    React.ComponentType<{ tool: NonNullable<ReturnType<typeof toolBySlug>> }>
  >
> = {
  'question-paper-generator': lazy(() => import('./pages/QuestionPaperTool')),
  'multiple-choice-quiz-maker': lazy(() => import('./pages/McqQuizTool')),
  'rubric-generator': lazy(() => import('./pages/RubricTool')),
  'report-card-comments-generator': lazy(() => import('./pages/ReportCommentsTool')),
  'lesson-plan-generator': lazy(() => import('./pages/LessonPlanTool')),
  'math-worksheet-generator': lazy(() => import('./pages/MathWorksheetTool')),
  'omr-sheet-generator': lazy(() => import('./pages/OmrSheetTool')),
  'hundred-chart': lazy(() => import('./pages/NumberChartTool')),
  'multiplication-tables': lazy(() => import('./pages/TimesTablesTool')),
  'place-value-chart': lazy(() => import('./pages/PlaceValueTool')),
  'ten-frames': lazy(() => import('./pages/TenFrameTool')),
  'bingo-card-generator': lazy(() => import('./pages/BingoTool')),
  'classroom-timer': lazy(() => import('./pages/ClassroomTimerTool')),
  'word-search-maker': lazy(() => import('./pages/WordSearchTool')),
  'crossword-maker': lazy(() => import('./pages/CrosswordTool')),
  'certificate-maker': lazy(() => import('./pages/CertificateTool')),
  'name-tag-maker': lazy(() => import('./pages/NameTagTool')),
  'seating-chart-maker': lazy(() => import('./pages/SeatingChartTool')),
  'flashcard-maker': lazy(() => import('./pages/FlashcardTool')),
};

function currentSlug(): ToolSlug | null {
  if (typeof window === 'undefined') return null;
  return toolSlugFromPath(window.location.pathname) ?? null;
}

function Seo({
  title,
  description,
  keywords,
  path,
  schema,
}: {
  title: string;
  description: string;
  keywords?: string;
  path: string;
  schema: object[];
}) {
  const url = getAbsoluteSiteUrl(path);
  return (
    <Helmet prioritizeSeoTags>
      <title>{title}</title>
      <meta name="description" content={description} />
      {keywords ? <meta name="keywords" content={keywords} /> : null}
      <link rel="canonical" href={url} />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={url} />
      <meta property="og:type" content="website" />
      {schema.map((s, i) => (
        <script key={i} type="application/ld+json">
          {JSON.stringify(s)}
        </script>
      ))}
    </Helmet>
  );
}

function Hub() {
  return (
    <div className="w-full bg-zinc-50">
      <Seo
        title={TOOLS_HUB.title}
        description={TOOLS_HUB.description}
        path={TOOLS_HUB.route}
        schema={
          TOOLS.length
            ? [
                {
                  '@context': 'https://schema.org',
                  '@type': 'ItemList',
                  name: 'Free tools for teachers',
                  itemListElement: TOOLS.map((t, i) => ({
                    '@type': 'ListItem',
                    position: i + 1,
                    name: t.name,
                    url: getAbsoluteSiteUrl(pathForTool(t.slug)),
                  })),
                },
              ]
            : []
        }
      />
      <div className="mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900 sm:text-4xl">
          {TOOLS_HUB.h1}
        </h1>
        <p className="mt-3 max-w-3xl text-base text-zinc-600">{TOOLS_HUB.intro}</p>
        {TOOLS.length === 0 ? (
          <ToolsEmptyState />
        ) : (
          <div
            className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
            data-testid="tools-hub"
          >
            {TOOLS.map((t) => (
              <ToolLink
                key={t.slug}
                href={pathForTool(t.slug)}
                className="group rounded-2xl border border-zinc-200 bg-white p-5 transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md"
              >
                <span className="block text-lg font-semibold text-zinc-900 group-hover:text-indigo-700">
                  {t.name}
                </span>
                <span className="mt-1 block text-sm text-zinc-600">{t.short}</span>
                <span className="mt-3 block text-sm font-semibold text-indigo-700">
                  Open free tool →
                </span>
              </ToolLink>
            ))}
          </div>
        )}
        <div className="mt-10 rounded-2xl border border-indigo-200 bg-indigo-50 p-6">
          <h2 className="text-xl font-bold text-indigo-950">Want AI to do the writing?</h2>
          <p className="mt-1 max-w-2xl text-indigo-900/80">
            KiwiTeach's assistant writes questions from your syllabus, builds papers from a question
            bank, runs online tests and checks OMR sheets with your phone.
          </p>
          <a
            href="/signup"
            className="mt-4 inline-block rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700"
          >
            Try KiwiTeach free
          </a>
        </div>
      </div>
    </div>
  );
}

/** Shown while the catalog (toolsCatalog.json) lists no tools. */
function ToolsEmptyState() {
  return (
    <div
      className="mt-8 flex flex-col items-center rounded-2xl border border-dashed border-zinc-300 bg-white px-6 py-16 text-center"
      data-testid="tools-empty"
    >
      <h2 className="text-xl font-semibold text-zinc-900">New free tools are coming soon</h2>
      <p className="mt-2 max-w-md text-sm text-zinc-600">
        We are building a fresh set of free tools for teachers. Each one will appear here as soon as
        it is ready.
      </p>
    </div>
  );
}

/** Public free tools: /tools (hub) and /tools/<slug>. Rendered inside the marketing shell. */
export default function ToolsApp() {
  const [slug, setSlug] = useState<ToolSlug | null>(currentSlug);
  useEffect(() => {
    const onPop = () => setSlug(currentSlug());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const tool = toolBySlug(slug);
  if (!tool) return <Hub />;
  const Page = PAGES[tool.slug];
  return (
    <>
      <Seo
        title={tool.title}
        description={tool.description}
        keywords={tool.keywords}
        path={pathForTool(tool.slug)}
        schema={[
          {
            '@context': 'https://schema.org',
            '@type': 'SoftwareApplication',
            name: `KiwiTeach ${tool.name}`,
            applicationCategory: 'EducationalApplication',
            operatingSystem: 'Web browser',
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
            description: tool.description,
            url: getAbsoluteSiteUrl(pathForTool(tool.slug)),
          },
          {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: tool.faq.map(([q, a]) => ({
              '@type': 'Question',
              name: q,
              acceptedAnswer: { '@type': 'Answer', text: a },
            })),
          },
          {
            '@context': 'https://schema.org',
            '@type': 'HowTo',
            name: `How to use the ${tool.name}`,
            step: tool.howTo.map((s, i) => ({ '@type': 'HowToStep', position: i + 1, text: s })),
          },
        ]}
      />
      <Suspense
        fallback={
          <div className="min-h-[60vh] bg-zinc-50 p-8 text-sm text-zinc-500">
            Loading {tool.name}…
          </div>
        }
      >
        <Page key={tool.slug} tool={tool} />
      </Suspense>
    </>
  );
}
