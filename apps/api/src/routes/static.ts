import { APP_PATH } from '@kiwiteach/shared';
import { IAT_PAPER_YEARS } from '@kiwiteach/shared/iat';
import { type Context, Hono } from 'hono';
import type { AppEnv } from '../env';
import {
  IAT_SUBJECTS,
  iiserChapterPage,
  iiserSubjectPage,
  iiserWeightagePage,
} from '../lib/iiser-chapter-pages';
import * as iiserCycle from '../lib/iiser-cycle-pages';
import { iiserMockTestPage } from '../lib/iiser-mock-pages';
import { iiserPatternPage, type SubjectCount } from '../lib/iiser-pattern-page';
import { type ChapterNameCount, iiserSyllabusPage } from '../lib/iiser-syllabus-page';
import { cutoffPage } from '../lib/neet-cutoff-page';
import {
  admitCardPage,
  answerKeyPage,
  applicationPage,
  examDatePage,
  reExamPage,
  resultPage,
  whatIsNeetPage,
} from '../lib/neet-cycle-pages';
import { biologyDiagramsPage, deletedSyllabusPage, mostRepeatedPage } from '../lib/neet-data-pages';
import { eligibilityPage, examDayPage } from '../lib/neet-fact-pages';
import {
  bestBooksPage,
  coursesPage,
  DELETED_SYLLABUS,
  examCentresPage,
  preparationPage,
} from '../lib/neet-guide-pages';
import { hiPatternPage, hiSyllabusPage, hiWhatIsNeetPage } from '../lib/neet-hindi-pages';
import { NEET_MOCKS } from '../lib/neet-mocks';
import {
  QUESTION_PAGES,
  type QuestionPageRow,
  questionHubPage,
  questionPage,
  questionPageByOldSlug,
  questionPageBySlug,
  similarPages,
} from '../lib/neet-question-pages';
import { chapterIndex, forPage, sparePages, yearCounts } from '../lib/page-guard';
import { type AnalysisRow, analysisPage } from '../lib/pyq-analysis-page';
import {
  CHAPTER_SUBJECTS,
  type ChapterYear,
  chapterPage,
  HUB_SUBJECTS,
  subjectHubPage,
} from '../lib/pyq-chapter-page';
import {
  IISER_PAPER,
  NEET_PAPER,
  type PaperExam,
  type PaperRow,
  paperSection,
} from '../lib/pyq-page';
import { type PaperCount, patternPage } from '../lib/pyq-pattern-page';
import {
  analysisRows,
  chapterNameCounts,
  chapterRows,
  DEFAULT_EXAM,
  figureRows,
  paperCounts,
  questionPageRows,
  removedChapterIndex,
  subjectCounts,
  syllabusChangeRows,
  yearQuestions,
  yearRows,
} from '../lib/pyq-public';
import {
  IISER_SUBJECTS,
  NEET_SUBJECTS,
  type SubjectExam,
  type SubjectRow,
  subjectPage,
} from '../lib/pyq-subject-page';
import { syllabusPage } from '../lib/pyq-syllabus-page';
import { type RemovedYear, weightagePage } from '../lib/pyq-weightage-page';

/** Questions of a past-paper page that show their answer (the free preview's count). */
const PAPER_PAGE_ANSWERS = 10;
/** Browsers keep a page an hour, the edge cache a day (purged after each deploy or data change). */
const PAPER_PAGE_CACHE = 'public, max-age=3600, s-maxage=86400';

/**
 * Buckets that were public in Supabase Storage. Their files are served to
 * anyone, as before; files from private buckets are never served from here.
 */
export const PUBLIC_BUCKETS = new Set([
  'question-images',
  'question-figures',
  'chapters',
  'branding-assets',
  'study-innovation-images',
  'pyq-images',
  'reference-question-images',
  'neet_assets',
  'blog-images',
]);

const FILE_CACHE = 'public, max-age=86400, stale-while-revalidate=604800';

/** Non-API paths the Worker answers: the app's deep links and moved files. */
export const staticRoutes = new Hono<AppEnv>()
  // Pages built from the database stay up when it is busy (lib/page-guard.ts).
  .use('/neet/*', sparePages)
  .use('/iiser/*', sparePages)
  .use('/hi/neet/*', sparePages)
  // The app is a single page: /app/<section>/... gets the app's page, files come from the build.
  // (Asking the assets for a missing path answers with the website's not-found page, an HTML
  // page, so pages and files are told apart by name.)
  .get(`${APP_PATH}/*`, async (c) => {
    const name = c.req.path.split('/').pop() ?? '';
    if (!name.includes('.')) {
      return c.env.ASSETS.fetch(new Request(new URL(APP_PATH, c.req.url), c.req.raw));
    }
    const asset = await c.env.ASSETS.fetch(c.req.raw);
    if (asset.headers.get('content-type')?.startsWith('text/html')) return c.text('Not found', 404);
    return asset;
  })
  // A past-paper year page: its pre-rendered HTML with the paper's questions put
  // into the fallback, so crawlers read the questions (lib/pyq-page.ts).
  .get('/neet/pyq/:year{[0-9]{4}}', (c) => paperPage(c, DEFAULT_EXAM, NEET_PAPER))
  .get('/iiser/pyq/:year{[0-9]{4}}', (c) => paperPage(c, 'iiser-iat', IISER_PAPER))
  // NEET questions by chapter: a hub per subject and a page per chapter (lib/pyq-chapter-page.ts).
  // One page per past-paper question, and the question bank hub (lib/neet-question-pages.ts).
  .get('/neet/questions', (c) => questionSite(c, null))
  .get('/neet/questions/:slug{[a-z0-9-]+}', (c) => questionSite(c, c.req.param('slug')))
  .get('/neet/pyq/:subject{[a-z]+}', (c) => chapterSite(c))
  .get('/neet/pyq/:subject{[a-z]+}/:chapter{[a-z0-9-]+}', (c) => chapterSite(c))
  // Questions per NCERT chapter over every NEET paper (lib/pyq-weightage-page.ts).
  .get('/neet/chapter-weightage', (c) => weightageSite(c))
  // The official NEET syllabus by unit, with its chapters and questions (lib/pyq-syllabus-page.ts).
  .get('/neet/syllabus', (c) => syllabusSite(c))
  // The NEET paper as NTA sets it, with what the past papers show (lib/pyq-pattern-page.ts).
  .get('/neet/exam-pattern', (c) => patternSite(c))
  // Fact pages from the NTA bulletin (lib/neet-fact-pages.ts); no database reads.
  .get('/neet/eligibility', (c) => factSite(c, 'eligibility'))
  .get('/neet/exam-day', (c) => factSite(c, 'exam-day'))
  .get('/neet/exam-date', () => htmlPage(examDatePage()))
  .get('/neet/2026-re-exam', () => htmlPage(reExamPage()))
  .get('/neet/application-form', () => htmlPage(applicationPage()))
  .get('/neet/admit-card', () => htmlPage(admitCardPage()))
  .get('/neet/answer-key', () => htmlPage(answerKeyPage()))
  .get('/neet/result', () => htmlPage(resultPage()))
  .get('/neet/what-is-neet', () => htmlPage(whatIsNeetPage()))
  // Pages built from our data on the papers (lib/neet-data-pages.ts).
  .get('/neet/most-repeated-topics', (c) => dataSite(c, 'most-repeated-topics'))
  .get('/neet/biology-diagram-questions', (c) => dataSite(c, 'biology-diagram-questions'))
  .get('/neet/best-books', (c) => dataSite(c, 'best-books'))
  .get('/neet/deleted-syllabus', (c) => dataSite(c, 'deleted-syllabus'))
  .get('/neet/exam-centres', () => htmlPage(examCentresPage()))
  .get('/neet/cutoff', () => htmlPage(cutoffPage()))
  .get('/neet/courses-after-neet', () => htmlPage(coursesPage()))
  .get('/neet/preparation-strategy', (c) => dataSite(c, 'preparation-strategy'))
  // Hindi versions of three guides (lib/neet-hindi-pages.ts), linked to the English pages
  // with hreflang.
  .get('/hi/neet/what-is-neet', () => htmlPage(hiWhatIsNeetPage()))
  .get('/hi/neet/exam-pattern', (c) => patternSite(c, 'hi'))
  .get('/hi/neet/syllabus', (c) => syllabusSite(c, 'hi'))
  // IISER guide pages: the official IAT pattern and syllabus with what our papers show
  // (lib/iiser-pattern-page.ts, lib/iiser-syllabus-page.ts).
  .get('/iiser/exam-pattern', (c) => iiserSite(c, 'exam-pattern'))
  // Chapter-wise IAT pages from the tagged papers (lib/iiser-chapter-pages.ts).
  .get('/iiser/chapter-weightage', (c) => iiserDataSite(c, 'weightage'))
  .get('/iiser/mock-test', (c) => iiserDataSite(c, 'mock-test'))
  .get('/iiser/pyq/:subject{[a-z]+}', (c) => iiserDataSite(c, 'subject'))
  .get('/iiser/pyq/:subject{[a-z]+}/:chapter{[a-z0-9-]+}', (c) => iiserDataSite(c, 'chapter'))
  .get('/iiser/syllabus', (c) => iiserSite(c, 'syllabus'))
  // Admission-cycle and institute pages from official notices (lib/iiser-cycle-pages.ts).
  .get('/iiser/exam-date', () => htmlPage(iiserCycle.examDatePage()))
  .get('/iiser/registration', () => htmlPage(iiserCycle.registrationPage()))
  .get('/iiser/admit-card', () => htmlPage(iiserCycle.admitCardPage()))
  .get('/iiser/answer-key', () => htmlPage(iiserCycle.answerKeyPage({ years: IAT_PAPER_YEARS })))
  .get('/iiser/result', () => htmlPage(iiserCycle.resultPage()))
  .get('/iiser/counselling', () => htmlPage(iiserCycle.counsellingPage()))
  .get('/iiser/seats', () => htmlPage(iiserCycle.seatsPage()))
  .get('/iiser/cutoff', () => htmlPage(iiserCycle.cutoffPage()))
  .get('/iiser/institutes', () => htmlPage(iiserCycle.institutesPage()))
  .get('/iiser/institutes/:slug{[a-z]+}', (c) => {
    const html = iiserCycle.institutePage(c.req.param('slug'));
    return html ? htmlPage(html) : c.notFound();
  })
  // A year's paper analysis (lib/pyq-analysis-page.ts); before the subject pages, which
  // would otherwise take "analysis" for a subject.
  .get('/neet/pyq/:year{[0-9]{4}}/analysis', (c) => analysisSite(c))
  // One subject of a year's paper, written in full here (lib/pyq-subject-page.ts).
  .get('/neet/pyq/:year{[0-9]{4}}/:subject{[a-z]+}', (c) =>
    subjectPaperPage(c, DEFAULT_EXAM, NEET_SUBJECTS),
  )
  .get('/iiser/pyq/:year{[0-9]{4}}/:subject{[a-z]+}', (c) =>
    subjectPaperPage(c, 'iiser-iat', IISER_SUBJECTS),
  )
  // The old app lived at /dashboard/<section>; the same sections now live at /app/<section>.
  .get('/dashboard', (c) => c.redirect(APP_PATH, 301))
  .get('/dashboard/*', (c) => {
    const url = new URL(c.req.url);
    return c.redirect(`${APP_PATH}${url.pathname.slice('/dashboard'.length)}${url.search}`, 301);
  })
  .get('/files/:bucket/*', async (c) => {
    const bucket = c.req.param('bucket');
    const rest = decodeURIComponent(c.req.path.slice(`/files/${bucket}/`.length));
    if (!PUBLIC_BUCKETS.has(bucket) || !rest || rest.split('/').includes('..')) {
      return c.text('Not found', 404);
    }
    const object = await c.env.FILES.get(`${bucket}/${rest}`, {
      onlyIf: c.req.raw.headers,
    });
    if (!object) return c.text('Not found', 404);
    const headers = new Headers();
    object.writeHttpMetadata(headers);
    headers.set('etag', object.httpEtag);
    headers.set('cache-control', FILE_CACHE);
    headers.set('x-content-type-options', 'nosniff');
    // Files are data, never pages: an uploaded SVG or HTML file must not run scripts here.
    headers.set(
      'content-security-policy',
      "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    );
    if (!('body' in object)) return new Response(null, { status: 304, headers });
    return new Response(object.body, { headers });
  });

/** A year page of past papers, with that year's questions put into its HTML. */
async function paperPage(c: Context<AppEnv>, exam: string, paper: PaperExam) {
  const page = await c.env.ASSETS.fetch(new Request(new URL(c.req.path, c.req.url), c.req.raw));
  if (!page.ok || !page.headers.get('content-type')?.startsWith('text/html')) return page;
  const year = Number(c.req.param('year'));
  const cache =
    typeof caches === 'undefined' ? null : (caches as unknown as { default: Cache }).default;
  const key = new Request(new URL(`${paper.path}/${year}?v=6f`, c.req.url).toString());
  const hit = await cache?.match(key);
  if (hit) return hit;
  let section = '';
  try {
    const rows = (await forPage(c, (db) =>
      yearQuestions(db, exam, year, 500),
    )) as unknown as PaperRow[];
    section = paperSection(year, rows, PAPER_PAGE_ANSWERS, paper);
  } catch (err) {
    // Without its questions the page is still the page; never fail it for them.
    console.error('paper page questions', err);
    return page;
  }
  const html = (await page.text()).replace('</main>', `${section}\n</main>`);
  const headers = new Headers(page.headers);
  headers.set('cache-control', PAPER_PAGE_CACHE);
  headers.delete('content-length');
  headers.delete('etag');
  const res = new Response(html, { status: 200, headers });
  if (cache && section) c.executionCtx.waitUntil(cache.put(key, res.clone()));
  return res;
}

/** A subject page of a past paper; the site's not-found page when the paper has no such subject. */
async function subjectPaperPage(c: Context<AppEnv>, exam: string, info: SubjectExam) {
  const year = Number(c.req.param('year'));
  const subject = c.req.param('subject') ?? '';
  const notFound = async () => {
    const page = await c.env.ASSETS.fetch(new Request(new URL('/404.html', c.req.url)));
    return new Response(page.body, { status: 404, headers: page.headers });
  };
  if (!info.subjects.includes(subject)) return notFound();
  const cache =
    typeof caches === 'undefined' ? null : (caches as unknown as { default: Cache }).default;
  const key = new Request(new URL(`${info.path}/${year}/${subject}?v=3f`, c.req.url).toString());
  const hit = await cache?.match(key);
  if (hit) return hit;
  const [rows, counts] = await forPage(c, (db) =>
    Promise.all([yearRows(db, exam, year), yearCounts(db, exam, 2000, 2100)]),
  );
  const html = subjectPage({
    exam: info,
    year,
    subject,
    rows: rows as unknown as SubjectRow[],
    explained: PAPER_PAGE_ANSWERS,
    years: counts.map((r) => r.year),
  });
  if (!html) return notFound();
  const res = new Response(html, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': PAPER_PAGE_CACHE },
  });
  if (cache) c.executionCtx.waitUntil(cache.put(key, res.clone()));
  return res;
}

/** A NEET subject hub or chapter page; the site's not-found page for a chapter with no questions. */
async function chapterSite(c: Context<AppEnv>) {
  const subject = c.req.param('subject') ?? '';
  const chapter = c.req.param('chapter');
  // Any other address under /neet/pyq is the website's, as before.
  const known: readonly string[] = chapter ? CHAPTER_SUBJECTS : HUB_SUBJECTS;
  if (!known.includes(subject)) return c.env.ASSETS.fetch(c.req.raw);
  const cache =
    typeof caches === 'undefined' ? null : (caches as unknown as { default: Cache }).default;
  const key = new Request(
    new URL(`/neet/pyq/${subject}${chapter ? `/${chapter}` : ''}?v=7f`, c.req.url).toString(),
  );
  const hit = await cache?.match(key);
  if (hit) return hit;
  const Subject = subject.charAt(0).toUpperCase() + subject.slice(1);
  const [index, counts, rows] = await forPage(c, (db) =>
    Promise.all([
      chapterIndex(db, DEFAULT_EXAM),
      yearCounts(db, DEFAULT_EXAM, 2000, 2100),
      chapter ? chapterRows(db, DEFAULT_EXAM, Subject, chapter) : Promise.resolve([]),
    ]),
  );
  const years = counts.map((r) => r.year);
  const html = chapter
    ? chapterPage({
        subject,
        slug: chapter,
        rows: rows as unknown as SubjectRow[],
        index: index as unknown as ChapterYear[],
        explained: PAPER_PAGE_ANSWERS,
        years,
      })
    : subjectHubPage({ subject, index: index as unknown as ChapterYear[], years });
  if (!html) {
    const page = await c.env.ASSETS.fetch(new Request(new URL('/404.html', c.req.url)));
    return new Response(page.body, { status: 404, headers: page.headers });
  }
  const res = new Response(html, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': PAPER_PAGE_CACHE },
  });
  if (cache) c.executionCtx.waitUntil(cache.put(key, res.clone()));
  return res;
}

/** The NEET chapter-weightage page, counted from the tagged past papers. */
async function weightageSite(c: Context<AppEnv>) {
  const cache =
    typeof caches === 'undefined' ? null : (caches as unknown as { default: Cache }).default;
  const key = new Request(new URL('/neet/chapter-weightage?v=5f', c.req.url).toString());
  const hit = await cache?.match(key);
  if (hit) return hit;
  const [index, removed] = await forPage(c, (db) =>
    Promise.all([chapterIndex(db, DEFAULT_EXAM), removedChapterIndex(db, DEFAULT_EXAM)]),
  );
  const html = weightagePage({
    index: index as unknown as ChapterYear[],
    removed: removed as unknown as RemovedYear[],
    asOf: new Date().toISOString().slice(0, 10),
  });
  if (!html) {
    const page = await c.env.ASSETS.fetch(new Request(new URL('/404.html', c.req.url)));
    return new Response(page.body, { status: 404, headers: page.headers });
  }
  const res = new Response(html, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': PAPER_PAGE_CACHE },
  });
  if (cache) c.executionCtx.waitUntil(cache.put(key, res.clone()));
  return res;
}

/** The NEET syllabus page, in English or Hindi. */
async function syllabusSite(c: Context<AppEnv>, lang: 'en' | 'hi' = 'en') {
  const cache =
    typeof caches === 'undefined' ? null : (caches as unknown as { default: Cache }).default;
  const path = lang === 'hi' ? '/hi/neet/syllabus?v=1f' : '/neet/syllabus?v=6f';
  const key = new Request(new URL(path, c.req.url).toString());
  const hit = await cache?.match(key);
  if (hit) return hit;
  const index = (await forPage(c, (db) =>
    chapterIndex(db, DEFAULT_EXAM),
  )) as unknown as ChapterYear[];
  const html = lang === 'hi' ? hiSyllabusPage({ index }) : syllabusPage({ index });
  const res = new Response(html, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': PAPER_PAGE_CACHE },
  });
  if (cache) c.executionCtx.waitUntil(cache.put(key, res.clone()));
  return res;
}

/** The NEET exam-pattern page, in English or Hindi. */
async function patternSite(c: Context<AppEnv>, lang: 'en' | 'hi' = 'en') {
  const cache =
    typeof caches === 'undefined' ? null : (caches as unknown as { default: Cache }).default;
  const path = lang === 'hi' ? '/hi/neet/exam-pattern?v=2f' : '/neet/exam-pattern?v=4f';
  const key = new Request(new URL(path, c.req.url).toString());
  const hit = await cache?.match(key);
  if (hit) return hit;
  const [index, papers] = await forPage(c, (db) =>
    Promise.all([chapterIndex(db, DEFAULT_EXAM), paperCounts(db, DEFAULT_EXAM)]),
  );
  const opts = {
    index: index as unknown as ChapterYear[],
    papers: papers as unknown as PaperCount[],
  };
  const html = lang === 'hi' ? hiPatternPage(opts) : patternPage(opts);
  const res = new Response(html, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': PAPER_PAGE_CACHE },
  });
  if (cache) c.executionCtx.waitUntil(cache.put(key, res.clone()));
  return res;
}

/** A NEET page built from our data on the papers (lib/neet-data-pages.ts). */
async function dataSite(
  c: Context<AppEnv>,
  page:
    | 'most-repeated-topics'
    | 'biology-diagram-questions'
    | 'best-books'
    | 'preparation-strategy'
    | 'deleted-syllabus',
) {
  const cache =
    typeof caches === 'undefined' ? null : (caches as unknown as { default: Cache }).default;
  const key = new Request(new URL(`/neet/${page}?v=2f`, c.req.url).toString());
  const hit = await cache?.match(key);
  if (hit) return hit;
  let html: string;
  if (page === 'most-repeated-topics') {
    const [index, papers] = await forPage(c, (db) =>
      Promise.all([chapterIndex(db, DEFAULT_EXAM), paperCounts(db, DEFAULT_EXAM)]),
    );
    const names = new Map<string, string>();
    for (const r of index as unknown as ChapterYear[])
      names.set(`${r.subject.toLowerCase()}/${r.slug}`, r.name);
    const years = [...new Set((papers as unknown as PaperCount[]).map((p) => p.year))].sort(
      (a, b) => a - b,
    );
    html = mostRepeatedPage({ names, papers: papers.length, years });
  } else if (page === 'deleted-syllabus') {
    const rows = await forPage(c, (db) => syllabusChangeRows(db, DEFAULT_EXAM));
    html = deletedSyllabusPage({ rows: rows as unknown as SubjectRow[], ...DELETED_SYLLABUS });
  } else if (page === 'best-books' || page === 'preparation-strategy') {
    const index = (await forPage(c, (db) =>
      chapterIndex(db, DEFAULT_EXAM),
    )) as unknown as ChapterYear[];
    html = page === 'best-books' ? bestBooksPage({ index }) : preparationPage({ index });
  } else {
    const rows = await forPage(c, (db) => figureRows(db, DEFAULT_EXAM, ['Botany', 'Zoology']));
    html = biologyDiagramsPage({
      rows: rows as unknown as SubjectRow[],
      hidden: MOCK_QUESTION_IDS,
    });
  }
  const res = new Response(html, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': PAPER_PAGE_CACHE },
  });
  if (cache) c.executionCtx.waitUntil(cache.put(key, res.clone()));
  return res;
}

/** A NEET fact page built from constants (eligibility, exam day). */
function factSite(_c: Context<AppEnv>, page: 'eligibility' | 'exam-day') {
  const html = page === 'eligibility' ? eligibilityPage() : examDayPage();
  return new Response(html, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': PAPER_PAGE_CACHE },
  });
}

/** A page built from constants, served with the paper-page cache header. */
function htmlPage(html: string) {
  return new Response(html, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': PAPER_PAGE_CACHE },
  });
}

/** An IISER guide page (exam pattern, syllabus), counted from the published IAT papers. */
async function iiserSite(c: Context<AppEnv>, page: 'exam-pattern' | 'syllabus') {
  const cache =
    typeof caches === 'undefined' ? null : (caches as unknown as { default: Cache }).default;
  const key = new Request(new URL(`/iiser/${page}?v=2`, c.req.url).toString());
  const hit = await cache?.match(key);
  if (hit) return hit;
  const html =
    page === 'exam-pattern'
      ? iiserPatternPage({
          counts: (await forPage(c, (db) =>
            subjectCounts(db, 'iiser-iat'),
          )) as unknown as SubjectCount[],
        })
      : iiserSyllabusPage({
          counts: (await forPage(c, (db) =>
            chapterNameCounts(db, 'iiser-iat'),
          )) as unknown as ChapterNameCount[],
        });
  const res = new Response(html, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': PAPER_PAGE_CACHE },
  });
  if (cache) c.executionCtx.waitUntil(cache.put(key, res.clone()));
  return res;
}

/** The IAT subject hubs, chapter pages, chapter weightage and mock-test page. */
async function iiserDataSite(
  c: Context<AppEnv>,
  page: 'weightage' | 'mock-test' | 'subject' | 'chapter',
) {
  const subject = c.req.param('subject') ?? '';
  const chapter = c.req.param('chapter') ?? '';
  if (
    (page === 'subject' || page === 'chapter') &&
    !(IAT_SUBJECTS as readonly string[]).includes(subject)
  ) {
    return c.env.ASSETS.fetch(c.req.raw);
  }
  const cache =
    typeof caches === 'undefined' ? null : (caches as unknown as { default: Cache }).default;
  const path =
    page === 'weightage'
      ? '/iiser/chapter-weightage'
      : page === 'mock-test'
        ? '/iiser/mock-test'
        : `/iiser/pyq/${subject}${chapter ? `/${chapter}` : ''}`;
  const key = new Request(new URL(`${path}?v=1f`, c.req.url).toString());
  const hit = await cache?.match(key);
  if (hit) return hit;
  const Subject = subject.charAt(0).toUpperCase() + subject.slice(1);
  const [index, counts, rows] = await forPage(c, (db) =>
    Promise.all([
      chapterIndex(db, 'iiser-iat'),
      yearCounts(db, 'iiser-iat', 2000, 2100),
      page === 'chapter' ? chapterRows(db, 'iiser-iat', Subject, chapter) : Promise.resolve([]),
    ]),
  );
  const years = counts.map((r) => r.year);
  const idx = index as unknown as ChapterYear[];
  const html =
    page === 'weightage'
      ? iiserWeightagePage({ index: idx, years })
      : page === 'mock-test'
        ? iiserMockTestPage({
            papers: counts.map((r) => ({
              year: r.year,
              questions: Number(r.question_count),
            })),
          })
        : page === 'subject'
          ? iiserSubjectPage({ subject, index: idx, years })
          : iiserChapterPage({
              subject,
              slug: chapter,
              rows: rows as unknown as SubjectRow[],
              index: idx,
              years,
              explained: PAPER_PAGE_ANSWERS,
            });
  if (!html) {
    const notFound = await c.env.ASSETS.fetch(new Request(new URL('/404.html', c.req.url)));
    return new Response(notFound.body, { status: 404, headers: notFound.headers });
  }
  const res = new Response(html, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': PAPER_PAGE_CACHE },
  });
  if (cache) c.executionCtx.waitUntil(cache.put(key, res.clone()));
  return res;
}

/** A question page, or the question bank hub when `slug` is null. */
async function questionSite(c: Context<AppEnv>, slug: string | null) {
  const page = slug === null ? null : questionPageBySlug(slug);
  const moved = slug !== null && !page ? questionPageByOldSlug(slug) : undefined;
  if (moved) return c.redirect(`/neet/questions/${moved.slug}`, 301);
  if (slug !== null && !page) {
    const notFound = await c.env.ASSETS.fetch(new Request(new URL('/404.html', c.req.url)));
    return new Response(notFound.body, { status: 404, headers: notFound.headers });
  }
  const cache =
    typeof caches === 'undefined' ? null : (caches as unknown as { default: Cache }).default;
  const key = new Request(new URL(`/neet/questions/${slug ?? ''}?v=3f`, c.req.url).toString());
  const hit = await cache?.match(key);
  if (hit) return hit;
  let html: string | null;
  if (page) {
    const similar = similarPages(page);
    const rows = (await forPage(c, (db) =>
      questionPageRows(db, DEFAULT_EXAM, [page.id, ...similar.map((p) => p.id)]),
    )) as unknown as QuestionPageRow[];
    const byId = new Map(rows.map((r) => [r.id, r]));
    html = questionPage({
      page,
      row: byId.get(page.id),
      similar: similar.flatMap((p) => {
        const row = byId.get(p.id);
        return row ? [{ page: p, row }] : [];
      }),
    });
  } else {
    const rows = (await forPage(c, (db) =>
      questionPageRows(
        db,
        DEFAULT_EXAM,
        QUESTION_PAGES.map((p) => p.id),
      ),
    )) as unknown as QuestionPageRow[];
    html = questionHubPage(rows);
  }
  if (!html) {
    const notFound = await c.env.ASSETS.fetch(new Request(new URL('/404.html', c.req.url)));
    return new Response(notFound.body, { status: 404, headers: notFound.headers });
  }
  const res = new Response(html, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': PAPER_PAGE_CACHE },
  });
  if (cache) c.executionCtx.waitUntil(cache.put(key, res.clone()));
  return res;
}

/** Question ids that never appear in full on public pages: the NEET full mocks'. */
const MOCK_QUESTION_IDS: ReadonlySet<string> = new Set(NEET_MOCKS.flatMap((m) => m.ids));

/** A year's paper analysis, compared with the paper before it. */
async function analysisSite(c: Context<AppEnv>) {
  const year = Number(c.req.param('year'));
  const cache =
    typeof caches === 'undefined' ? null : (caches as unknown as { default: Cache }).default;
  const key = new Request(new URL(`/neet/pyq/${year}/analysis?v=2f`, c.req.url).toString());
  const hit = await cache?.match(key);
  if (hit) return hit;
  const [rows, counts] = await forPage(c, (db) =>
    Promise.all([
      analysisRows(db, DEFAULT_EXAM, [year - 1, year]),
      yearCounts(db, DEFAULT_EXAM, 2000, 2100),
    ]),
  );
  const html = analysisPage({
    year,
    rows: rows as unknown as AnalysisRow[],
    hidden: MOCK_QUESTION_IDS,
    years: counts.map((r) => r.year),
  });
  if (!html) {
    const notFound = await c.env.ASSETS.fetch(new Request(new URL('/404.html', c.req.url)));
    return new Response(notFound.body, { status: 404, headers: notFound.headers });
  }
  const res = new Response(html, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': PAPER_PAGE_CACHE },
  });
  if (cache) c.executionCtx.waitUntil(cache.put(key, res.clone()));
  return res;
}
