import { toolSlugFromPath } from '../tools/catalog';
import { isPublicMockDatabase, isPublicMockTest } from './MockTests/publicMockTests';

/**
 * Public marketing URLs for the SPA (History API). Keep in sync with sitemap and LandingSeoHelmet canonicals.
 */

export type LandingMarketingTab =
  | 'home'
  | 'features'
  /** /neet, the NEET hub. */
  | 'neet-hub'
  /** /neet/pyq[/<year>], the past papers. */
  | 'neet'
  /** /iiser, the IISER hub. */
  | 'iiser-hub'
  /** /iiser/pyq[/<year>], the IISER Aptitude Test past papers. */
  | 'iiser'
  | 'test-prep'
  | 'mock-tests'
  | 'pricing'
  | 'blog'
  | 'blog-post'
  | 'privacy'
  | 'terms'
  | 'about'
  | 'contact'
  | 'team'
  | 'editorial'
  | 'html-sitemap'
  | 'kiwiscan'
  | 'kiwitable'
  /** Free browser tools: /tools hub and /tools/<slug> (rendered by features/tools/ToolsApp). */
  | 'tools';

export const AUTH_PATH = {
  login: '/login',
  signup: '/signup',
  forgotPassword: '/forgot-password',
} as const;

export type AuthPathMode = 'login' | 'signup' | 'forgot-password';

export function parseAuthPath(pathname: string): AuthPathMode | null {
  const p = normalizeMarketingPathname(pathname);
  if (p === AUTH_PATH.login) return 'login';
  if (p === AUTH_PATH.signup) return 'signup';
  if (p === AUTH_PATH.forgotPassword) return 'forgot-password';
  return null;
}

export function isAuthPath(pathname: string): boolean {
  return parseAuthPath(pathname) != null;
}

export function pathForAuthMode(mode: AuthPathMode): string {
  if (mode === 'signup') return AUTH_PATH.signup;
  if (mode === 'forgot-password') return AUTH_PATH.forgotPassword;
  return AUTH_PATH.login;
}

export const MARKETING_PATH = {
  home: '/',
  features: '/features',
  /** The NEET hub: past papers, mock tests, articles and the school page live under it. */
  neetHub: '/neet',
  neetTestPrep: '/neet/test-prep',
  neetPyq: '/neet/pyq',
  mockTests: '/neet/mock-tests',
  /** The IISER hub and its past papers (IISER Aptitude Test). */
  iiserHub: '/iiser',
  iiserPyq: '/iiser/pyq',
  pricing: '/pricing',
  blog: '/blog',
  privacy: '/privacy',
  terms: '/terms',
  about: '/about',
  contact: '/contact',
  team: '/team',
  editorial: '/editorial-guidelines',
  htmlSitemap: '/sitemap',
  /** Product pages: KiwiScan OMR scanner app and KiwiTable school timetable. */
  kiwiScan: '/omr-scanner/kiwiscan',
  kiwiTable: '/school-timetable/kiwitable',
  tools: '/tools',
} as const;

export const NEET_PYQ_YEAR_START = 2012;
export const NEET_PYQ_YEAR_END = 2026;
/** IISER Aptitude Test papers on the site (there was no IAT in 2020). */
export const IISER_PYQ_YEARS: readonly number[] = [2017, 2018, 2019, 2021, 2022, 2023, 2024, 2025];

export type ParsedMarketingRoute = {
  tab: LandingMarketingTab;
  blogSlug: string | null;
  /** The past-paper year of the page: NEET on 'neet', IISER on 'iiser'. */
  neetPyqYear: number | null;
  mockDbSlug: string | null;
  mockTestId: string | null;
};

function baseRoute(
  tab: LandingMarketingTab,
  blogSlug: string | null = null,
  neetPyqYear: number | null = null,
  mockDbSlug: string | null = null,
  mockTestId: string | null = null,
): ParsedMarketingRoute {
  return { tab, blogSlug, neetPyqYear, mockDbSlug, mockTestId };
}

/** Normalize pathname: no query/hash, trim trailing slashes except root. */
export function normalizeMarketingPathname(pathname: string): string {
  const raw = pathname.split('?')[0].split('#')[0];
  if (!raw || raw === '/') return '/';
  const trimmed = raw.replace(/\/+$/, '');
  return trimmed || '/';
}

/** Map browser path to landing tab + optional blog slug. Unknown paths → home. */
export function parseMarketingPath(pathname: string): ParsedMarketingRoute {
  const path = normalizeMarketingPathname(pathname);
  if (path === '/') return baseRoute('home');

  const segments = path.split('/').filter(Boolean);
  const head = segments[0];

  if (head === 'blog') {
    if (segments.length >= 2) {
      return baseRoute('blog-post', decodeURIComponent(segments.slice(1).join('/')));
    }
    return baseRoute('blog');
  }

  if (head === 'neet') {
    const [, section, ...rest] = segments;
    if (!section) return baseRoute('neet-hub');
    if (section === 'pyq') {
      const year = rest[0] ? Number.parseInt(rest[0], 10) : null;
      if (rest.length === 1 && isNeetPyqYear(year)) return baseRoute('neet', null, year);
      if (rest.length === 0) return baseRoute('neet');
    }
    if (section === 'mock-tests' && isMockTestsPath(segments.slice(1))) {
      const dbSlug = rest[0] ? decodeURIComponent(rest[0]) : null;
      const testId = rest[1] ? decodeURIComponent(rest[1]) : null;
      return baseRoute('mock-tests', null, null, dbSlug, testId);
    }
    if (section === 'test-prep' && rest.length === 0) return baseRoute('test-prep');
  }

  if (head === 'iiser') {
    const [, section, ...rest] = segments;
    if (!section) return baseRoute('iiser-hub');
    if (section === 'pyq') {
      const year = rest[0] ? Number.parseInt(rest[0], 10) : null;
      if (rest.length === 1 && isIiserPyqYear(year)) return baseRoute('iiser', null, year);
      if (rest.length === 0) return baseRoute('iiser');
    }
  }

  if (head === 'tools' && toolSlugFromPath(path) !== undefined) return baseRoute('tools');

  if (path === MARKETING_PATH.features) return baseRoute('features');
  if (path === MARKETING_PATH.pricing) return baseRoute('pricing');
  if (path === MARKETING_PATH.privacy) return baseRoute('privacy');
  if (path === MARKETING_PATH.terms) return baseRoute('terms');
  if (path === MARKETING_PATH.about) return baseRoute('about');
  if (path === MARKETING_PATH.contact) return baseRoute('contact');
  if (path === MARKETING_PATH.team) return baseRoute('team');
  if (path === MARKETING_PATH.editorial) return baseRoute('editorial');
  if (path === MARKETING_PATH.htmlSitemap) return baseRoute('html-sitemap');
  if (path === MARKETING_PATH.kiwiScan) return baseRoute('kiwiscan');
  if (path === MARKETING_PATH.kiwiTable) return baseRoute('kiwitable');

  return baseRoute('home');
}

/** True if pathname should be handled by the marketing shell (not e.g. /dashboard). */
export function isRecognizedMarketingPath(pathname: string): boolean {
  const p = normalizeMarketingPathname(pathname);
  if (p === '/') return true;
  const segs = p.split('/').filter(Boolean);
  if (segs[0] === 'blog') return true;
  if (segs[0] === 'neet') {
    if (segs.length === 1) return true;
    if (segs[1] === 'pyq') {
      if (segs.length === 2) return true;
      if (segs.length === 3) return isNeetPyqYear(Number.parseInt(segs[2], 10));
      return false;
    }
    if (segs[1] === 'mock-tests') return isMockTestsPath(segs.slice(1));
    return segs.length === 2 && segs[1] === 'test-prep';
  }
  if (segs[0] === 'iiser') {
    if (segs.length === 1) return true;
    if (segs[1] !== 'pyq') return false;
    if (segs.length === 2) return true;
    return segs.length === 3 && isIiserPyqYear(Number.parseInt(segs[2], 10));
  }
  if (segs[0] === 'tools') return toolSlugFromPath(p) !== undefined;
  return (
    p === MARKETING_PATH.features ||
    p === MARKETING_PATH.pricing ||
    p === MARKETING_PATH.privacy ||
    p === MARKETING_PATH.terms ||
    p === MARKETING_PATH.about ||
    p === MARKETING_PATH.contact ||
    p === MARKETING_PATH.team ||
    p === MARKETING_PATH.editorial ||
    p === MARKETING_PATH.htmlSitemap ||
    p === MARKETING_PATH.kiwiScan ||
    p === MARKETING_PATH.kiwiTable
  );
}

/**
 * `/neet/mock-tests`, or a database or test the site lists (MockTests/publicMockTests.json).
 * Anything else under /neet/mock-tests is not a page, like an unknown /tools/<slug>.
 */
function isMockTestsPath(segments: string[]): boolean {
  if (segments.length === 1) return true;
  let db: string;
  let test: string;
  try {
    [, db, test] = segments.map((s) => decodeURIComponent(s));
  } catch {
    return false;
  }
  if (segments.length === 2) return isPublicMockDatabase(db);
  if (segments.length === 3) return isPublicMockTest(db, test);
  return false;
}

export function isNeetPyqYear(year: number | null | undefined): year is number {
  return (
    typeof year === 'number' &&
    Number.isInteger(year) &&
    year >= NEET_PYQ_YEAR_START &&
    year <= NEET_PYQ_YEAR_END
  );
}

export function pathForNeetPyqYear(year: number): string {
  return `${MARKETING_PATH.neetPyq}/${year}`;
}

export function isIiserPyqYear(year: number | null | undefined): year is number {
  return typeof year === 'number' && IISER_PYQ_YEARS.includes(year);
}

export function pathForIiserPyqYear(year: number): string {
  return `${MARKETING_PATH.iiserPyq}/${year}`;
}

export function pathForMockTests(dbSlug?: string | null, testId?: string | null): string {
  if (dbSlug && testId) {
    return `${MARKETING_PATH.mockTests}/${encodeURIComponent(dbSlug)}/${encodeURIComponent(testId)}`;
  }
  if (dbSlug) {
    return `${MARKETING_PATH.mockTests}/${encodeURIComponent(dbSlug)}`;
  }
  return MARKETING_PATH.mockTests;
}

/** Path for history / <a href>. */
export function pathForMarketingTab(tab: LandingMarketingTab, blogSlug?: string | null): string {
  if (tab === 'blog-post' && blogSlug) {
    const enc = blogSlug
      .split('/')
      .map((s) => encodeURIComponent(s))
      .join('/');
    return `${MARKETING_PATH.blog}/${enc}`;
  }
  switch (tab) {
    case 'home':
      return MARKETING_PATH.home;
    case 'features':
      return MARKETING_PATH.features;
    case 'test-prep':
      return MARKETING_PATH.neetTestPrep;
    case 'neet-hub':
      return MARKETING_PATH.neetHub;
    case 'neet':
      return MARKETING_PATH.neetPyq;
    case 'mock-tests':
      return MARKETING_PATH.mockTests;
    case 'iiser-hub':
      return MARKETING_PATH.iiserHub;
    case 'iiser':
      return MARKETING_PATH.iiserPyq;
    case 'pricing':
      return MARKETING_PATH.pricing;
    case 'blog':
      return MARKETING_PATH.blog;
    case 'privacy':
      return MARKETING_PATH.privacy;
    case 'terms':
      return MARKETING_PATH.terms;
    case 'about':
      return MARKETING_PATH.about;
    case 'contact':
      return MARKETING_PATH.contact;
    case 'team':
      return MARKETING_PATH.team;
    case 'editorial':
      return MARKETING_PATH.editorial;
    case 'html-sitemap':
      return MARKETING_PATH.htmlSitemap;
    case 'kiwiscan':
      return MARKETING_PATH.kiwiScan;
    case 'kiwitable':
      return MARKETING_PATH.kiwiTable;
    case 'tools':
      return MARKETING_PATH.tools;
    case 'blog-post':
      return MARKETING_PATH.blog;
    default:
      return MARKETING_PATH.home;
  }
}
