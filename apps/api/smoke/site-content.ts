import type { SmokeContext } from './online-exam';
import { seoChecks } from './seo';

/** A post, a tool and a mock test the site used to have, all removed. */
const OLD_POST = 'how-to-make-a-question-paper';
const OLD_TOOL = 'omr-sheet-generator';
const OLD_MOCKS = '/neet/mock-tests/iiser';

/**
 * The blog, the free tools and the first public mock tests were cleared to
 * start again (the engines stay; a new item is a data entry). The blog and
 * tools pages show an empty state, the sitemap lists none of the old items, and an old address
 * is a real 404 (smoke/seo.ts checks the rest of the not-found handling).
 */
export async function siteContentChecks(ctx: SmokeContext) {
  const { page, base, check } = ctx;

  const get = async (path: string, type: string) => {
    const res = await page.request.get(`${base}${path}`);
    if (res.status() !== 200) throw new Error(`${path}: HTTP ${res.status()}`);
    if (!(res.headers()['content-type'] ?? '').includes(type)) {
      throw new Error(`${path}: ${res.headers()['content-type']}`);
    }
    return res.text();
  };
  const want = (path: string, body: string, text: string, present = true) => {
    if (body.includes(text) !== present) {
      throw new Error(`${path}: ${present ? 'missing' : 'unexpected'} ${text}`);
    }
  };

  await check('blog and tools show their empty states, and mock tests their page', async () => {
    const blog = await get('/blog', 'text/html');
    want('/blog', blog, '<link rel="canonical" href="https://www.kiwiteach.com/blog" />');
    want('/blog', blog, 'New articles are on the way');
    want('/blog', blog, 'https://www.kiwiteach.com/blog/', false);
    const sitemap = await get('/sitemap.xml', 'xml');
    for (const gone of ['/blog/', '/tools/', '/neet/mock-tests/'])
      want('/sitemap.xml', sitemap, gone, false);
    want('/sitemap.xml', sitemap, '/tools</loc>');

    await page.goto(`${base}/tools`);
    await page.getByTestId('tools-empty').getByText('New free tools are coming soon').waitFor();
    await page.goto(`${base}/neet/mock-tests`);
    await page.getByRole('heading', { level: 1, name: /mock test/i }).waitFor();
  });

  await check('old post, tool and mock test addresses are not pages any more', async () => {
    for (const path of [
      `/blog/${OLD_POST}`,
      `/tools/${OLD_TOOL}`,
      OLD_MOCKS,
      `${OLD_MOCKS}/smoke-mock`,
    ]) {
      const res = await page.request.get(`${base}${path}`);
      // A real 404 with the not-found page, not the home page with 200.
      if (res.status() !== 404) throw new Error(`${path}: HTTP ${res.status()}, want 404`);
      const body = await res.text();
      want(path, body, 'This page does not exist');
      for (const gone of ['OMR Sheet Generator', 'Smoke Mock Test']) want(path, body, gone, false);
    }
  });

  await seoChecks(ctx);
}
