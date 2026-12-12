import type { SmokeContext } from './online-exam';

const SLUG = 'how-to-make-a-question-paper';

/**
 * The blog is static (decision 0022): /blog, a post and /sitemap.xml come
 * straight from the site's pre-rendered files, with their own head tags.
 */
export async function siteBlogChecks(ctx: SmokeContext) {
  const { page, base, check } = ctx;

  await check('the static blog, a post and the sitemap are served', async () => {
    const want = async (path: string, type: string, texts: string[]) => {
      const res = await page.request.get(`${base}${path}`);
      if (res.status() !== 200) throw new Error(`${path}: HTTP ${res.status()}`);
      if (!(res.headers()['content-type'] ?? '').includes(type)) {
        throw new Error(`${path}: ${res.headers()['content-type']}`);
      }
      const body = await res.text();
      for (const text of texts) {
        if (!body.includes(text)) throw new Error(`${path}: missing ${text}`);
      }
    };
    await want('/blog', 'text/html', [
      '<link rel="canonical" href="https://www.kiwiteach.com/blog" />',
    ]);
    await want(`/blog/${SLUG}`, 'text/html', [
      `<link rel="canonical" href="https://www.kiwiteach.com/blog/${SLUG}" />`,
      'How to Make a Question Paper',
    ]);
    await want('/sitemap.xml', 'xml', [`/blog/${SLUG}</loc>`]);
    await page.goto(`${base}/blog/${SLUG}`);
    await page.getByRole('heading', { level: 1 }).first().waitFor();
  });
}
