import type { SmokeContext } from './online-exam';

const TITLE = 'Smoke blog post';
const SLUG = 'smoke-blog-post';

/**
 * Smoke checks for the blog (decision 0022): the operator writes a post in
 * Admin, sees the live preview, publishes it, and it opens on the public
 * site with its own head tags, in the blog list and in the sitemap.
 */
export async function blogChecks(ctx: SmokeContext) {
  const { page, base, check } = ctx;

  await check('an operator writes and publishes a blog post', async () => {
    await page.goto(`${base}/app/admin`);
    await page
      .getByRole('navigation', { name: 'Admin' })
      .getByRole('button', { name: 'Blog', exact: true })
      .click();
    await page.getByRole('button', { name: 'New post' }).click();
    await page.getByLabel('Title', { exact: true }).fill(TITLE);
    await page.getByText(`Free: the post will be at /blog/${SLUG}.`).waitFor();
    await page.getByLabel('Excerpt').fill('A post written in the smoke test.');
    await page
      .getByRole('textbox', { name: 'Body' })
      .fill('## Why it matters\n\nTeachers can **publish** without a deploy. <b>not html</b>');
    const preview = page.getByRole('article', { name: 'Preview' });
    await preview.getByRole('heading', { name: 'Why it matters' }).waitFor();
    await preview.getByText('<b>not html</b>').waitFor();
    await page.getByRole('button', { name: 'Publish', exact: true }).click();
    await page.getByText('Published. It is on the blog now.').waitFor();
    await page.getByRole('link', { name: 'View on site' }).waitFor();
  });

  await check('the published post opens on the public site', async () => {
    const raw = await page.request.get(`${base}/blog/${SLUG}`);
    const html = await raw.text();
    for (const expected of [
      `<title>${TITLE} | KiwiTeach</title>`,
      `<link rel="canonical" href="https://www.kiwiteach.com/blog/${SLUG}" />`,
      '"@type":"BlogPosting"',
    ]) {
      if (!html.includes(expected)) throw new Error(`post page lacks ${expected}`);
    }
    await page.goto(`${base}/blog/${SLUG}`);
    await page.getByRole('heading', { level: 1, name: TITLE }).waitFor();
    await page.getByRole('heading', { name: 'Why it matters' }).first().waitFor();
    await page.goto(`${base}/blog`);
    await page.getByRole('link', { name: TITLE }).first().waitFor();
    const sitemap = await (await page.request.get(`${base}/sitemap.xml`)).text();
    if (!sitemap.includes(`/blog/${SLUG}</loc>`)) throw new Error('post missing from sitemap');
  });
}
