import type { SmokeContext } from './online-exam';

/** A post, a tool and a mock test the site used to have, all removed. */
const OLD_POST = 'how-to-make-a-question-paper';
const OLD_TOOL = 'omr-sheet-generator';
const OLD_MOCKS = '/mock-tests/iiser';

/**
 * The blog, the free tools and the public mock tests were cleared to start
 * again (the engines stay; a new item is a data entry). Their index pages show
 * an empty state, the sitemap lists none of the old items, and an old address
 * gets the site's normal not-found handling instead of a broken page.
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

  await check('blog, tools and mock tests show their empty states', async () => {
    const blog = await get('/blog', 'text/html');
    want('/blog', blog, '<link rel="canonical" href="https://www.kiwiteach.com/blog" />');
    want('/blog', blog, 'New articles are on the way');
    want('/blog', blog, 'https://www.kiwiteach.com/blog/', false);
    const sitemap = await get('/sitemap.xml', 'xml');
    for (const gone of ['/blog/', '/tools/', '/mock-tests/'])
      want('/sitemap.xml', sitemap, gone, false);
    want('/sitemap.xml', sitemap, '/tools</loc>');

    await page.goto(`${base}/tools`);
    await page.getByTestId('tools-empty').getByText('New free tools are coming soon').waitFor();
    await page.goto(`${base}/mock-tests`);
    await page.getByTestId('mock-tests-empty').getByText('New mock tests are on the way').waitFor();
  });

  await check('old post, tool and mock test addresses are not pages any more', async () => {
    const post = await get(`/blog/${OLD_POST}`, 'text/html');
    want(`/blog/${OLD_POST}`, post, `kiwiteach.com/blog/${OLD_POST}"`, false);
    await page.goto(`${base}/blog/${OLD_POST}`);
    await page.getByText('Article not found.').waitFor();

    const tool = await get(`/tools/${OLD_TOOL}`, 'text/html');
    want(`/tools/${OLD_TOOL}`, tool, `kiwiteach.com/tools/${OLD_TOOL}"`, false);
    for (const path of [`/tools/${OLD_TOOL}`, OLD_MOCKS, `${OLD_MOCKS}/smoke-mock`]) {
      await page.goto(`${base}${path}`);
      // Unknown addresses fall back to the home page, as any other unknown path does.
      await page.getByRole('heading', { level: 1 }).first().waitFor();
      for (const gone of ['OMR Sheet Generator', 'Smoke Mock Test']) {
        if ((await page.getByText(gone).count()) > 0) throw new Error(`${path} shows ${gone}`);
      }
    }
  });
}
