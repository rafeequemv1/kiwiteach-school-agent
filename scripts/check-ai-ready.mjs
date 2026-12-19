import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { llmsFullPath, llmsFullText } from './llms-full.mjs';

// Keeps the public site ready to be read and cited by search engines and AI
// assistants (run by `pnpm lint`, after check-seo-canonicals.mjs):
// - robots.txt gives each named search/AI crawler its own group with the
//   same private paths disallowed (a named group replaces `*` for it);
// - llms.txt follows llmstxt.org, links only real pages, names the support
//   address; llms-full.txt is what scripts/llms-full.mjs writes;
// - each key page's pre-rendered HTML shows its definition and FAQ
//   (apps/site/src/seo/pageFaqs.ts; the build adds the matching FAQPage data);
// - prices quoted in copy are the prices in packages/shared/src/plans.ts;
// - the 404 and sign-in pages are noindex; the IndexNow key file holds the key;
// - no retired support address is left anywhere.
// The served side (404 status, text/plain, Organization email) is in
// apps/api/smoke/seo.ts.
const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const site = path.join(repo, 'apps/site');
const ORIGIN = 'https://www.kiwiteach.com';
const failures = [];
const fail = (file, message) => failures.push(`${path.relative(repo, file)}: ${message}`);
const read = (file) => readFileSync(file, 'utf8');

const { SUPPORT_EMAIL } = await import(
  pathToFileURL(path.join(repo, 'packages/shared/src/contact.ts')).href
);
const { INDEXNOW_KEY } = await import(
  pathToFileURL(path.join(repo, 'packages/shared/src/indexnow.ts')).href
);
const { PLANS } = await import(pathToFileURL(path.join(repo, 'packages/shared/src/plans.ts')).href);
const { PAGE_ANSWERS } = await import(pathToFileURL(path.join(site, 'src/seo/pageFaqs.ts')).href);
const { KIWISCAN_FAQS, KIWITABLE_FAQS } = await import(
  pathToFileURL(path.join(site, 'src/features/landing/products/productContent.ts')).href
);

function pageFile(publicPath) {
  if (publicPath === '/') return path.join(site, 'index.html');
  const own = path.join(site, publicPath.slice(1), 'index.html');
  return existsSync(own) ? own : path.join(site, 'public', publicPath.slice(1), 'index.html');
}
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// robots.txt
const AI_CRAWLERS = [
  'OAI-SearchBot',
  'ChatGPT-User',
  'GPTBot',
  'ClaudeBot',
  'Claude-SearchBot',
  'Claude-User',
  'PerplexityBot',
  'Perplexity-User',
  'Google-Extended',
  'Applebot',
  'Applebot-Extended',
  'Bingbot',
  'Googlebot',
  'DuckAssistBot',
  'Meta-ExternalAgent',
  'CCBot',
];
const PRIVATE = ['/api/', '/app', '/dashboard/', '/login', '/signup'];
const robotsPath = path.join(site, 'public/robots.txt');
const robots = read(robotsPath);
const groups = new Map();
for (const block of robots.split(/\n\s*\n/)) {
  const lines = block
    .split('\n')
    .map((l) => l.replace(/#.*/, '').trim())
    .filter(Boolean);
  const agents = lines.filter((l) => /^user-agent:/i.test(l)).map((l) => l.split(':')[1].trim());
  for (const agent of agents) groups.set(agent.toLowerCase(), lines);
}
for (const agent of ['*', ...AI_CRAWLERS]) {
  const lines = groups.get(agent.toLowerCase());
  if (!lines) {
    fail(robotsPath, `no group for ${agent}`);
    continue;
  }
  if (!lines.includes('Allow: /')) fail(robotsPath, `${agent} must have Allow: /`);
  for (const p of PRIVATE) {
    if (!lines.includes(`Disallow: ${p}`)) fail(robotsPath, `${agent} must disallow ${p}`);
  }
}
if (/^LLMs:/im.test(robots)) fail(robotsPath, '"LLMs:" is not a robots.txt directive');

// llms.txt and llms-full.txt
const sitemap = read(path.join(site, 'public/sitemap.xml'));
// Pages in every sitemap: sitemap.xml, the past-paper subject pages (sitemap-papers.xml),
// the NEET chapter pages (sitemap-chapters.xml), the IISER guides (sitemap-iiser.xml) and
// the NEET question pages (sitemap-questions.xml).
const papers =
  read(path.join(site, 'public/sitemap-papers.xml')) +
  read(path.join(site, 'public/sitemap-chapters.xml')) +
  read(path.join(site, 'public/sitemap-iiser.xml')) +
  read(path.join(site, 'public/sitemap-questions.xml'));
const sitemapUrls = new Set(
  [...(sitemap + papers).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]),
);
const extraUrls = new Set([
  `${ORIGIN}/sitemap.xml`,
  `${ORIGIN}/llms.txt`,
  `${ORIGIN}/llms-full.txt`,
]);
const llmsPath = path.join(site, 'public/llms.txt');
const llms = read(llmsPath);
if (!/^# KiwiTeach\n\n> \S/.test(llms))
  fail(llmsPath, 'must start with "# KiwiTeach" and a > summary');
if (!llms.includes(SUPPORT_EMAIL)) fail(llmsPath, `must give the contact ${SUPPORT_EMAIL}`);
for (const [, url] of llms.matchAll(/\]\((https?:[^)\s]+)\)/g)) {
  if (!sitemapUrls.has(url) && !extraUrls.has(url)) fail(llmsPath, `links to ${url}, not a page`);
}
for (const word of [
  'b2c_',
  'school_admin',
  'reviewer',
  'developer',
  'operator',
  'MCP',
  'gateway',
]) {
  if (llms.includes(word)) fail(llmsPath, `mentions an internal name: ${word}`);
}
if (!existsSync(llmsFullPath) || read(llmsFullPath) !== (await llmsFullText())) {
  fail(llmsFullPath, 'is stale: run node scripts/llms-full.mjs');
}

// Answer-ready copy on the key pages.
const faqPages = { ...Object.fromEntries(Object.entries(PAGE_ANSWERS).map(([p, a]) => [p, a])) };
faqPages['/omr-scanner/kiwiscan'] = { faqs: KIWISCAN_FAQS };
faqPages['/school-timetable/kiwitable'] = { faqs: KIWITABLE_FAQS };
for (const [publicPath, answers] of Object.entries(faqPages)) {
  const file = pageFile(publicPath);
  const html = read(file);
  if (answers.definition && !html.includes(esc(answers.definition))) {
    fail(file, 'must show its definition (seo/pageFaqs.ts) near the top');
  }
  if (!html.includes('<section id="faq">')) fail(file, 'must show its FAQ in <section id="faq">');
  for (const f of answers.faqs) {
    if (
      !html.includes(`<dt>${esc(f.question)}</dt>`) ||
      !html.includes(`<dd>${esc(f.answer)}</dd>`)
    ) {
      fail(file, `FAQ "${f.question}" differs from the page's FAQ data`);
    }
  }
}

// Prices in the copy are the plans' prices.
const inr = (paise) => `₹${(paise / 100).toLocaleString('en-IN')}`;
const realPrices = new Set(
  PLANS.flatMap((p) => [p.monthlyPaise, p.yearlyPaise])
    .filter((v) => v)
    .map(inr),
);
for (const file of [
  path.join(site, 'src/seo/pageFaqs.ts'),
  pageFile('/pricing'),
  pageFile('/'),
  llmsPath,
  llmsFullPath,
]) {
  for (const [price] of read(file).matchAll(/₹[\d,]+/g)) {
    if (!realPrices.has(price))
      fail(file, `${price} is not a price in packages/shared/src/plans.ts`);
  }
}
for (const price of realPrices) {
  if (!read(pageFile('/pricing')).includes(price)) fail(pageFile('/pricing'), `must show ${price}`);
}

// Pages that are not search results.
const notFound = path.join(site, 'public/404.html');
if (!existsSync(notFound) || !/<meta name="robots" content="noindex/.test(read(notFound))) {
  fail(notFound, 'must exist and be noindex (the Worker serves it with HTTP 404)');
}
for (const p of ['/login', '/signup', '/forgot-password']) {
  const file = path.join(site, p.slice(1), 'index.html');
  if (!existsSync(file) || !/<meta name="robots" content="noindex/.test(read(file))) {
    fail(file, `${p} must have its own noindex page (otherwise it would be a 404)`);
  }
}

// IndexNow key file.
const keyFile = path.join(site, 'public', `${INDEXNOW_KEY}.txt`);
if (!existsSync(keyFile) || read(keyFile).trim() !== INDEXNOW_KEY) {
  fail(keyFile, 'must exist and hold the IndexNow key (scripts/indexnow-submit.mjs)');
}

// The old support address no longer receives mail.
const RETIRED = ['support@kiwiteach.com', 'kiwiteachonline@gmail.com'];
const SKIP = new Set(['node_modules', 'dist', '.git', 'migrations', '.wrangler']);
function* textFiles(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) yield* textFiles(full);
    else if (/\.(ts|tsx|mjs|js|json|jsonc|html|txt|xml|md)$/.test(name)) yield full;
  }
}
for (const dir of ['apps', 'packages', 'scripts']) {
  for (const file of textFiles(path.join(repo, dir))) {
    if (file === fileURLToPath(import.meta.url)) continue;
    const text = read(file);
    for (const address of RETIRED) {
      if (text.includes(address)) fail(file, `uses ${address}; write ${SUPPORT_EMAIL}`);
    }
  }
}

if (failures.length > 0) {
  console.error('AI-readiness check failed:');
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}
console.log('AI-readiness check passed: robots groups, llms files, FAQs, prices, 404, IndexNow');
