import { INDEXNOW_KEY, SUPPORT_EMAIL } from '@kiwiteach/shared';
import type { SmokeContext } from './online-exam';

/**
 * What crawlers and AI assistants get from the served site (the source files
 * are checked by scripts/check-ai-ready.mjs): plain-text robots, llms and
 * IndexNow files; real 404s for addresses that are not pages; pre-rendered
 * pages with the Organization's email and their FAQ data, and noindex only
 * where it belongs. Signed out, without a browser: crawlers run no scripts.
 */
export async function seoChecks(ctx: SmokeContext) {
  const { browser, base, check } = ctx;
  const context = await browser.newContext();
  const get = (path: string) => context.request.get(`${base}${path}`, { maxRedirects: 0 });

  try {
    await check('robots, llms and IndexNow files are served as plain text', async () => {
      const files: Array<[string, (body: string) => boolean]> = [
        ['/robots.txt', (b) => b.includes('User-agent: ClaudeBot') && b.includes('Sitemap:')],
        ['/llms.txt', (b) => b.startsWith('# KiwiTeach\n\n> ') && b.includes(SUPPORT_EMAIL)],
        ['/llms-full.txt', (b) => b.startsWith('# KiwiTeach') && b.includes(SUPPORT_EMAIL)],
        [`/${INDEXNOW_KEY}.txt`, (b) => b.trim() === INDEXNOW_KEY],
      ];
      for (const [path, ok] of files) {
        const res = await get(path);
        const type = res.headers()['content-type'] ?? '';
        if (res.status() !== 200 || !/^text\/(plain|markdown)/.test(type)) {
          throw new Error(`${path}: HTTP ${res.status()} ${type}`);
        }
        if (!ok(await res.text())) throw new Error(`${path}: unexpected body`);
      }
    });

    await check('an address that is not a page is a noindex 404', async () => {
      for (const path of ['/no-such-page', '/neet/pyq/1999', '/features/extra']) {
        const res = await get(path);
        const body = await res.text();
        if (res.status() !== 404 || !body.includes('<meta name="robots" content="noindex')) {
          throw new Error(`${path}: HTTP ${res.status()}`);
        }
      }
      // The app's deep links and the API are not touched by the website's 404.
      if ((await get('/app/reports')).status() !== 200) throw new Error('/app/reports');
      if ((await get('/app/assets/missing.js')).status() !== 404) throw new Error('app asset');
      if ((await get('/api/me')).status() !== 401) throw new Error('/api/me');
    });

    await check(
      'public pages carry their text, Organization and FAQ before any script',
      async () => {
        for (const path of [
          '/',
          '/features',
          '/neet/test-prep',
          '/neet/pyq',
          '/pricing',
          '/about',
        ]) {
          const res = await get(path);
          if (res.status() !== 200) throw new Error(`${path}: HTTP ${res.status()}`);
          if (/noindex/i.test(res.headers()['x-robots-tag'] ?? ''))
            throw new Error(`${path}: noindex`);
          const html = await res.text();
          const ld = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
          const graph = (JSON.parse(ld ?? '{}')['@graph'] ?? []) as Array<Record<string, unknown>>;
          const org = graph.find((n) => [n['@type']].flat().includes('Organization'));
          if (org?.email !== SUPPORT_EMAIL) throw new Error(`${path}: Organization email`);
          if (!graph.some((n) => n['@type'] === 'WebSite')) throw new Error(`${path}: no WebSite`);
          if (!/<h1[^>]*>/.test(html) || /noindex/.test(html)) throw new Error(`${path}: page`);
          const faq = graph.some((n) => n['@type'] === 'FAQPage');
          if (faq !== (path !== '/about') || (faq && !html.includes('<section id="faq">'))) {
            throw new Error(`${path}: FAQ data and visible FAQ disagree`);
          }
        }
      },
    );

    await check('sign-in pages and the app are noindex', async () => {
      for (const path of ['/login', '/signup', '/app']) {
        const res = await get(path);
        if (res.status() !== 200 || !/noindex/i.test(res.headers()['x-robots-tag'] ?? '')) {
          throw new Error(`${path}: HTTP ${res.status()} ${res.headers()['x-robots-tag']}`);
        }
      }
    });
  } finally {
    await context.close();
  }
}
