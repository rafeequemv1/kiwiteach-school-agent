// Puts the built website and app together for the Worker's static assets:
//
//   dist/            the public website (apps/site/dist), served at /
//   dist/app/        the signed-in app (apps/web/dist, built with base /app/)
//   dist/_headers    security and cache headers for both (see below)
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'dist');
const site = path.join(root, 'apps/site/dist');
const web = path.join(root, 'apps/web/dist');
for (const dir of [site, web]) {
  if (!existsSync(path.join(dir, 'index.html'))) throw new Error(`${dir} is not built`);
}

rmSync(out, { recursive: true, force: true });
cpSync(site, out, { recursive: true });
cpSync(web, path.join(out, 'app'), { recursive: true });

// The public site: its own files, plus Google Analytics and Piqo analytics,
// and Google One Tap on the sign-in page (script, iframe, FedCM calls and
// its stylesheet, all under accounts.google.com/gsi/).
// Inline scripts stay allowed for the analytics snippets and JSON-LD in the
// pre-rendered pages; nothing may use eval. The policy lives in
// packages/shared/src/site-headers.json.
const siteHeaders = JSON.parse(
  readFileSync(path.join(root, 'packages/shared/src/site-headers.json'), 'utf8'),
);
const SITE_CSP = siteHeaders.csp.join('; ');

// worker-src and manifest-src name the app's own service worker and manifest
// (decision 0018); 'self' only, so no other script can be installed as one.
// Other hosts, each for one thing and no more:
//   Google Analytics and Piqo analytics, as on the site (apps/web/index.html;
//   gtag's set-up is the self-hosted analytics.js, so no inline scripts);
//   Charla live chat, which only operators load, on the admin pages
//   (apps/web/src/features/admin/live-chat.ts).
const GA = 'https://*.google-analytics.com https://*.analytics.google.com';
const GTM = 'https://www.googletagmanager.com';
const PIQO = 'https://piqo.app';
const CHARLA = 'https://app.charla.com';
const APP_CSP = [
  "default-src 'self'",
  `script-src 'self' ${GTM} ${PIQO} ${CHARLA}`,
  `style-src 'self' ${CHARLA}`,
  "style-src-attr 'unsafe-inline'",
  `img-src 'self' data: ${GA} ${GTM} ${CHARLA}`,
  "font-src 'self'",
  `connect-src 'self' ${GA} ${GTM} ${PIQO} ${CHARLA} wss://app.charla.com`,
  `frame-src ${CHARLA}`,
  "worker-src 'self'",
  "manifest-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

// The app's own rules. Its pages reach the assets as /app (routes/static.ts
// asks for the app's page by that address), which '/app/*' does not match,
// so '/app' gets the same rules: otherwise the page itself would carry the
// website's looser policy.
const APP_RULES = {
  '! Content-Security-Policy': '',
  '! X-Frame-Options': '',
  'Content-Security-Policy': APP_CSP,
  'X-Frame-Options': 'DENY',
  // The signed-in app is never a search result (robots.txt keeps crawlers out too).
  'X-Robots-Tag': 'noindex, nofollow',
};
// Sign-in pages: the same, on top of their noindex meta tag.
const NOINDEX = { 'X-Robots-Tag': 'noindex, nofollow' };

const rules = {
  '/*': {
    'Content-Security-Policy': SITE_CSP,
    ...siteHeaders.headers,
  },
  '/app': APP_RULES,
  '/app/*': APP_RULES,
  // Vite puts a content hash in these file names, so they never change.
  '/assets/*': { 'Cache-Control': 'public, max-age=31536000, immutable' },
  '/app/assets/*': { 'Cache-Control': 'public, max-age=31536000, immutable' },
  // The app's service worker must be checked for updates on every visit.
  '/app/sw.js': { 'Cache-Control': 'no-cache' },
  '/app/manifest.webmanifest': { 'Cache-Control': 'public, max-age=3600' },
  '/landing/*': { 'Cache-Control': 'public, max-age=31536000, immutable' },
  '/robots.txt': { 'Cache-Control': 'public, max-age=3600, s-maxage=86400' },
  '/sitemap.xml': { 'Cache-Control': 'public, max-age=3600, s-maxage=86400' },
  '/sitemap-papers.xml': { 'Cache-Control': 'public, max-age=3600, s-maxage=86400' },
  '/sitemap-chapters.xml': { 'Cache-Control': 'public, max-age=3600, s-maxage=86400' },
  '/sitemap-iiser.xml': { 'Cache-Control': 'public, max-age=3600, s-maxage=86400' },
  '/sitemap-questions.xml': { 'Cache-Control': 'public, max-age=3600, s-maxage=86400' },
  '/sitemap-index.xml': { 'Cache-Control': 'public, max-age=3600, s-maxage=86400' },
  // Plain-text summaries for AI assistants (https://llmstxt.org).
  '/llms.txt': { 'Cache-Control': 'public, max-age=3600, s-maxage=86400' },
  '/llms-full.txt': { 'Cache-Control': 'public, max-age=3600, s-maxage=86400' },
  '/login': NOINDEX,
  '/signup': NOINDEX,
  '/forgot-password': NOINDEX,
  '/sw.js': { 'Cache-Control': 'public, max-age=0, must-revalidate' },
  '/manifest.webmanifest': { 'Cache-Control': 'public, max-age=3600' },
  '/og-default.png': { 'Cache-Control': 'public, max-age=86400, immutable' },
  '/favicon.svg': { 'Cache-Control': 'public, max-age=86400, immutable' },
  '/pwa-192.png': { 'Cache-Control': 'public, max-age=86400, immutable' },
  '/pwa-512.png': { 'Cache-Control': 'public, max-age=86400, immutable' },
  '/apple-touch-icon.png': { 'Cache-Control': 'public, max-age=86400, immutable' },
};

const text = Object.entries(rules)
  .map(([route, headers]) =>
    [
      route,
      ...Object.entries(headers).map(([k, v]) => (k.startsWith('!') ? `  ${k}` : `  ${k}: ${v}`)),
    ].join('\n'),
  )
  .join('\n\n');
writeFileSync(path.join(out, '_headers'), `${text}\n`);
console.log(`assembled ${out}`);
