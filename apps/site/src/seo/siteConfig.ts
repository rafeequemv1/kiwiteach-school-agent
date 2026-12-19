/**
 * Production marketing site (served by the Cloudflare Worker). Keep this on the Google-indexed www host.
 * Used for canonical URLs, OG tags, sitemap, robots, and JSON-LD.
 */
export const PRODUCTION_SITE_ORIGIN = 'https://www.kiwiteach.com';

const CANONICAL_KIWITEACH_HOSTS = new Set(['kiwiteach.com', 'www.kiwiteach.com']);

export function normalizeSiteOrigin(origin: string): string {
  const trimmed = origin.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  try {
    const url = new URL(trimmed);
    if (CANONICAL_KIWITEACH_HOSTS.has(url.hostname.toLowerCase())) {
      return PRODUCTION_SITE_ORIGIN;
    }
    return url.origin.replace(/\/+$/, '');
  } catch {
    return trimmed;
  }
}

export const SITE_NAME = 'KiwiTeach';

export const SITE_TAGLINE = 'Education, with context';

/** Default meta description (home / app shell). Broader positioning; NEET/test prep lives on Test Prep. */
export const HOME_DESCRIPTION =
  'Free NEET and IISER past papers as timed tests with answers and explanations, and AI tools for teachers to plan lessons, build tests and give feedback.';

export const HOME_KEYWORDS =
  'KiwiTeach, online exam software, NEET test generator, teacher quiz tool, paper test maker, question bank, OMR, institute exams, India, formative assessment, AI for teachers';

export function getSiteOrigin(): string {
  const env = (import.meta.env.VITE_SITE_URL as string | undefined)?.trim();
  if (env) return normalizeSiteOrigin(env);
  if (import.meta.env.PROD) return PRODUCTION_SITE_ORIGIN;
  if (typeof window !== 'undefined') return normalizeSiteOrigin(window.location.origin);
  return '';
}

export function normalizeCanonicalPath(path: string): string {
  const trimmed = path.trim();
  if (!trimmed) return '/';

  try {
    const url = new URL(trimmed);
    return url.pathname.replace(/\/+$/, '') || '/';
  } catch {
    const withoutQueryOrHash = trimmed.split('?')[0].split('#')[0];
    const withLeadingSlash = withoutQueryOrHash.startsWith('/')
      ? withoutQueryOrHash
      : `/${withoutQueryOrHash}`;
    return withLeadingSlash.replace(/\/+$/, '') || '/';
  }
}

export function getAbsoluteSiteUrl(path = '/'): string {
  const base = getSiteOrigin() || PRODUCTION_SITE_ORIGIN;
  const normalizedPath = normalizeCanonicalPath(path);
  return `${base}${normalizedPath === '/' ? '/' : normalizedPath}`;
}

/** Absolute URL for default Open Graph / Twitter image (raster for crawler compatibility). */
export function getDefaultOgImageUrl(): string {
  return getAbsoluteSiteUrl('/og-default.png');
}
