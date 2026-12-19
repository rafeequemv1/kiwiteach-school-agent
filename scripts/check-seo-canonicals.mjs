import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Ported from the old app's lint:seo: every public URL uses the indexed www
// origin, the sitemap, robots.txt, llms.txt and HTML sitemap list the public
// pages, and each page's pre-rendered HTML carries its canonical, hreflang,
// title, description, headings, social tags and enough fallback text.
// Run by `pnpm lint`. (The old Vercel redirect and rewrite checks are gone:
// the bare domain is redirected by a Cloudflare rule and the canonical-host
// middleware, and pre-rendered pages are plain files.)
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '../apps/site');
const preferredOrigin = 'https://www.kiwiteach.com';
// Every sitemap entry must carry a valid ISO date (YYYY-MM-DD) that is not in the future.
const earliestSitemapLastmod = '2026-06-15';

const skipDirs = new Set(['.git', 'dist', 'node_modules', 'vendor']);
const textExtensions = new Set([
  '.css',
  '.html',
  '.js',
  '.json',
  '.jsx',
  '.md',
  '.mjs',
  '.sql',
  '.ts',
  '.tsx',
  '.txt',
  '.xml',
]);

const failures = [];
const expectedSitemapPaths = [
  '/',
  '/features',
  '/neet',
  '/neet/test-prep',
  '/neet/pyq',
  ...Array.from({ length: 15 }, (_, index) => `/neet/pyq/${2012 + index}`),
  '/iiser',
  '/iiser/pyq',
  ...[2017, 2018, 2019, 2021, 2022, 2023, 2024, 2025].map((year) => `/iiser/pyq/${year}`),
  '/pricing',
  '/omr-scanner/kiwiscan',
  '/school-timetable/kiwitable',
  '/tools',
  '/privacy',
  '/terms',
  '/about',
  '/contact',
  '/team',
  '/editorial-guidelines',
  '/sitemap',
  '/blog',
  '/neet/mock-tests',
];

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (!skipDirs.has(entry.name)) {
        files.push(...(await walk(path.join(dir, entry.name))));
      }
      continue;
    }

    if (entry.isFile() && textExtensions.has(path.extname(entry.name))) {
      files.push(path.join(dir, entry.name));
    }
  }

  return files;
}

function addFailure(file, message) {
  failures.push(`${path.relative(root, file)}: ${message}`);
}

function fileForPublicPath(publicPath) {
  if (publicPath === '/') return path.join(root, 'index.html');
  const rel = publicPath.slice(1);
  // Pages the site's own app renders have their HTML beside index.tsx; the rest are static files.
  const own = path.join(root, rel, 'index.html');
  return existsSync(own) ? own : path.join(root, 'public', rel, 'index.html');
}

function extractTag(html, tagName) {
  return (
    html.match(new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i'))?.[1]?.trim() || ''
  );
}

function extractMeta(html, attr, value) {
  const tag =
    html.match(new RegExp(`<meta(?=[^>]*\\b${attr}=["']${value}["'])[^>]*>`, 'i'))?.[0] || '';
  return tag.match(/\bcontent=["']([^"']+)["']/i)?.[1]?.trim() || '';
}

function extractLink(html, rel, extraAttr = '') {
  const extra = extraAttr ? `(?=[^>]*${extraAttr})` : '';
  const tag =
    html.match(new RegExp(`<link(?=[^>]*\\brel=["']${rel}["'])${extra}[^>]*>`, 'i'))?.[0] || '';
  return tag.match(/\bhref=["']([^"']+)["']/i)?.[1]?.trim() || '';
}

function bodyWordCount(html) {
  const body = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i)?.[1] || html;
  return body
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z0-9#]+;/gi, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 1).length;
}

function trackUnique(map, value, file, label) {
  const normalized = value.trim().toLowerCase();
  if (!normalized) return;
  const existing = map.get(normalized);
  if (existing) {
    addFailure(file, `${label} duplicates ${path.relative(root, existing)}`);
    return;
  }
  map.set(normalized, file);
}

const files = await walk(root);

for (const file of files) {
  const content = await readFile(file, 'utf8');
  if (/https?:\/\/kiwiteach\.com\b/i.test(content)) {
    addFailure(file, 'use the indexed www origin, not the bare kiwiteach.com origin');
  }

  if (/http:\/\/www\.kiwiteach\.com\b/i.test(content)) {
    addFailure(file, 'use https for the canonical www origin');
  }
}

const sitemapPath = path.join(root, 'public', 'sitemap.xml');
const sitemap = await readFile(sitemapPath, 'utf8');
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
for (const loc of locs) {
  if (!loc.startsWith(`${preferredOrigin}/`)) {
    addFailure(sitemapPath, `<loc>${loc}</loc> must start with ${preferredOrigin}/`);
  }
}
for (const expectedPath of expectedSitemapPaths) {
  const expectedLoc = `${preferredOrigin}${expectedPath === '/' ? '/' : expectedPath}`;
  if (!locs.includes(expectedLoc)) {
    addFailure(sitemapPath, `missing public URL ${expectedLoc}`);
  }
}
const urlBlocks = [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((match) => match[1]);
const todayIso = new Date().toISOString().slice(0, 10);
for (const block of urlBlocks) {
  const loc = block.match(/<loc>([^<]+)<\/loc>/)?.[1] || 'unknown URL';
  const lastmod = block.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1];
  if (!lastmod || !/^\d{4}-\d{2}-\d{2}$/.test(lastmod) || Number.isNaN(Date.parse(lastmod))) {
    addFailure(sitemapPath, `${loc} must include a valid ISO lastmod (YYYY-MM-DD)`);
    continue;
  }
  if (lastmod < earliestSitemapLastmod) {
    addFailure(sitemapPath, `${loc} lastmod ${lastmod} is older than ${earliestSitemapLastmod}`);
  }
  if (lastmod > todayIso) {
    addFailure(sitemapPath, `${loc} lastmod ${lastmod} is in the future`);
  }
}

const robotsPath = path.join(root, 'public', 'robots.txt');
const robots = await readFile(robotsPath, 'utf8');
// robots.txt lists one master sitemap (sitemap-index.xml), which lists every sitemap file
// in public/; the sitemaps it lists (sitemap-papers.xml, ...) follow the address and date rules.
const listed = [...robots.matchAll(/^Sitemap:\s*(\S+)/gim)].map((m) => m[1]);
if (listed.length !== 1 || !listed[0].endsWith('/sitemap-index.xml')) {
  addFailure(robotsPath, 'must list exactly one sitemap: the master sitemap-index.xml');
}
const indexPath = path.join(root, 'public', 'sitemap-index.xml');
const indexXml = await readFile(indexPath, 'utf8').catch(() => '');
const sitemapLocs = [...indexXml.matchAll(/<sitemap>[\s\S]*?<loc>([^<]+)<\/loc>/g)].map(
  (m) => m[1],
);
for (const file of (await readdir(path.join(root, 'public'))).filter(
  (f) => /^sitemap(-[a-z]+)?\.xml$/.test(f) && f !== 'sitemap-index.xml',
)) {
  if (!sitemapLocs.includes(`${preferredOrigin}/${file}`)) {
    addFailure(indexPath, `does not list public/${file}`);
  }
}
for (const loc of sitemapLocs) {
  const name = new URL(loc).pathname;
  if (name === '/sitemap.xml') continue;
  const file = path.join(root, 'public', name);
  let xml = '';
  try {
    xml = await readFile(file, 'utf8');
  } catch {
    addFailure(indexPath, `lists ${loc}, but public${name} does not exist`);
    continue;
  }
  for (const block of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const loc = block[1].match(/<loc>([^<]+)<\/loc>/)?.[1] ?? 'unknown URL';
    const lastmod = block[1].match(/<lastmod>([^<]+)<\/lastmod>/)?.[1] ?? '';
    if (!loc.startsWith(`${preferredOrigin}/`))
      addFailure(file, `<loc>${loc}</loc> must start with ${preferredOrigin}/`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(lastmod) || lastmod > todayIso)
      addFailure(file, `${loc} needs a valid lastmod, not in the future`);
  }
}
if (!robots.includes(`Sitemap: ${preferredOrigin}/sitemap-index.xml`)) {
  addFailure(robotsPath, `Sitemap must point to ${preferredOrigin}/sitemap-index.xml`);
}
// robots.txt groups for AI crawlers, llms.txt, the FAQs and the 404 page: check-ai-ready.mjs.
for (const privatePath of ['/api/', '/dashboard/']) {
  if (!robots.includes(`Disallow: ${privatePath}`)) {
    addFailure(robotsPath, `private path ${privatePath} must be disallowed`);
  }
}

const llmsPath = path.join(root, 'public', 'llms.txt');
const llms = await readFile(llmsPath, 'utf8');
for (const requiredUrl of [
  `${preferredOrigin}/`,
  `${preferredOrigin}/neet/test-prep`,
  `${preferredOrigin}/neet/pyq`,
  `${preferredOrigin}/sitemap.xml`,
]) {
  if (!llms.includes(requiredUrl)) {
    addFailure(llmsPath, `missing required URL ${requiredUrl}`);
  }
}

const htmlSitemapPath = path.join(root, 'public', 'sitemap', 'index.html');
const htmlSitemap = await readFile(htmlSitemapPath, 'utf8');
for (const expectedPath of expectedSitemapPaths) {
  const expectedUrl = `${preferredOrigin}${expectedPath === '/' ? '/' : expectedPath}`;
  if (!htmlSitemap.includes(expectedUrl)) {
    addFailure(htmlSitemapPath, `missing internal link to ${expectedUrl}`);
  }
}

// An index with no items listed must show its empty state, and nothing public
// may link to a post, tool or mock test page that no longer exists. (The NEET
// full mocks run on /neet/mock-tests itself, so that index is never empty.) A new item
// is a data entry plus its pre-rendered page, listed here in the sitemap.
const emptyStates = [
  ['/blog', 'New articles are on the way'],
  ['/tools', 'New free tools are coming soon'],
];
for (const [indexPath, text] of emptyStates) {
  const file = fileForPublicPath(indexPath);
  const html = await readFile(file, 'utf8');
  const deeper = new RegExp(`${preferredOrigin}${indexPath}/[a-z0-9-]`, 'i');
  const listed = locs.some((loc) => deeper.test(loc));
  if (!listed && !html.includes(text)) {
    addFailure(file, `has no items and must show its empty state ("${text}")`);
  }
}
for (const file of [sitemapPath, llmsPath, htmlSitemapPath, path.join(root, 'index.html')]) {
  const content = await readFile(file, 'utf8');
  for (const match of content.matchAll(
    new RegExp(`${preferredOrigin}/(?:blog|tools|neet/mock-tests)/[^\\s"'<)]+`, 'g'),
  )) {
    const linked = match[0].slice(preferredOrigin.length).replace(/\/+$/, '');
    if (!existsSync(fileForPublicPath(linked))) {
      addFailure(file, `links to ${match[0]}, which has no page`);
    }
  }
}

const seenTitles = new Map();
const seenDescriptions = new Map();
const seenH1s = new Map();
const seenPrimaryH2s = new Map();
for (const expectedPath of expectedSitemapPaths) {
  const file = fileForPublicPath(expectedPath);
  const html = await readFile(file, 'utf8');
  const expectedUrl = `${preferredOrigin}${expectedPath === '/' ? '/' : expectedPath}`;
  const title = extractTag(html, 'title');
  const description = extractMeta(html, 'name', 'description');
  const keywords = extractMeta(html, 'name', 'keywords');
  const canonical = extractLink(html, 'canonical');
  const h1 = extractTag(html, 'h1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const primaryH2 = extractTag(html, 'h2')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (canonical !== expectedUrl) {
    addFailure(file, `canonical must be ${expectedUrl}`);
  }
  if (!html.includes(`hreflang="en-IN" href="${expectedUrl}"`)) {
    addFailure(file, `missing en-IN hreflang for ${expectedUrl}`);
  }
  if (!html.includes(`hreflang="x-default" href="${expectedUrl}"`)) {
    addFailure(file, `missing x-default hreflang for ${expectedUrl}`);
  }
  if (title.length < 30) {
    addFailure(file, 'title is too short for crawl quality');
  }
  if (description.length < 80) {
    addFailure(file, 'meta description is too short for crawl quality');
  }
  if (!keywords) {
    addFailure(file, 'missing route-specific meta keywords');
  }
  if (!h1) {
    addFailure(file, 'missing H1');
  }
  if (!primaryH2) {
    addFailure(file, 'missing primary H2');
  }
  if (
    !extractMeta(html, 'property', 'og:title') ||
    !extractMeta(html, 'property', 'og:description') ||
    !extractMeta(html, 'property', 'og:image')
  ) {
    addFailure(file, 'missing complete Open Graph tags');
  }
  if (
    !extractMeta(html, 'name', 'twitter:card') ||
    !extractMeta(html, 'name', 'twitter:title') ||
    !extractMeta(html, 'name', 'twitter:description') ||
    !extractMeta(html, 'name', 'twitter:image')
  ) {
    addFailure(file, 'missing complete Twitter card tags');
  }
  if (bodyWordCount(html) < 180) {
    addFailure(file, 'visible fallback content is too thin');
  }

  trackUnique(seenTitles, title, file, 'title');
  trackUnique(seenDescriptions, description, file, 'meta description');
  trackUnique(seenH1s, h1, file, 'H1');
  trackUnique(seenPrimaryH2s, primaryH2, file, 'primary H2');
}

const siteConfigPath = path.join(root, 'src', 'seo', 'siteConfig.ts');
const siteConfig = await readFile(siteConfigPath, 'utf8');
if (!siteConfig.includes(`PRODUCTION_SITE_ORIGIN = '${preferredOrigin}'`)) {
  addFailure(siteConfigPath, `PRODUCTION_SITE_ORIGIN must be ${preferredOrigin}`);
}

if (failures.length > 0) {
  console.error('SEO canonical check failed:');
  for (const failure of failures) {
    console.error(`- ${failure}`);
  }
  process.exit(1);
}

console.log(`SEO canonical check passed: all production URLs use ${preferredOrigin}`);
