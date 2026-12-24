import { type Context, Hono } from 'hono';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import {
  IAT_BOOK,
  IAT_FULL_MOCKS,
  IAT_PREVIEW_COUNT,
  iatTest,
  iatTestList,
  iatTestQuestions,
  iatTestRows,
  isIatPdf,
} from '../lib/iat-tests';
import { iatChapterTestsPage, iatMockBookPage, iatMockPage } from '../lib/iiser-mock-pages';
import { forPage, sparePages } from '../lib/page-guard';
import { asUser, asVisitor } from '../lib/tenant';

/**
 * The IAT mock test series (lib/iat-tests.ts), with the same rules as the past
 * papers: anyone sees the list and the first questions of a test; the whole test
 * and the printable PDFs are free but need a sign-in.
 */
const PUBLIC_CACHE = 'public, max-age=300, s-maxage=3600';

/** Browsers keep a page an hour, the edge a day (purged after each deploy), as in static.ts. */
const PAGE_CACHE = 'public, max-age=3600, s-maxage=86400';
/** Pages in the printed book (R2 mock-pdf/iat-mock-test-book.pdf). */
const BOOK_PAGES = 151;

const html = (body: string) =>
  new Response(body, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': PAGE_CACHE },
  });

async function missing(c: Context<AppEnv>) {
  const page = await c.env.ASSETS.fetch(new Request(new URL('/404.html', c.req.url)));
  return new Response(page.body, { status: 404, headers: page.headers });
}

function testOf(c: Context<AppEnv>) {
  const test = iatTest(c.req.param('slug') ?? '');
  if (!test) throw new ApiError(404, 'test_not_available', 'Test not available.');
  return test;
}

export const iatTestRoutes = new Hono<AppEnv>()
  // The test screen is a page of the site's own build (apps/site/iiser/mock-test/start).
  .get('/iiser/mock-test/start', (c) => c.env.ASSETS.fetch(c.req.raw))
  .use('/iiser/mock-test/*', sparePages)
  .get('/iiser/mock-test/chapter-wise', () => html(iatChapterTestsPage()))
  .get('/iiser/mock-test/book', () => html(iatMockBookPage(BOOK_PAGES)))
  .get('/iiser/mock-test/:n{[1-9][0-9]?}', async (c) => {
    const n = Number(c.req.param('n'));
    const test = IAT_FULL_MOCKS[n - 1];
    const page = test && iatMockPage(n, await forPage(c, (db) => iatTestRows(db, test.ids)));
    if (page) return html(page);
    return missing(c);
  })
  .get('/iiser/mock-test/:rest{.+}', missing)
  .get('/api/public/iat-tests', (c) => {
    c.header('Cache-Control', PUBLIC_CACHE);
    return c.json(iatTestList());
  })
  .get('/api/public/iat-tests/:slug/preview', async (c) => {
    const ids = testOf(c).ids.slice(0, IAT_PREVIEW_COUNT);
    const rows = await asVisitor(c, (db) => iatTestQuestions(db, ids));
    c.header('Cache-Control', PUBLIC_CACHE);
    return c.json(rows);
  })
  .get('/api/content/iat-tests/:slug', async (c) => {
    const { ids } = testOf(c);
    return c.json(await asUser(c, (db) => iatTestQuestions(db, ids)));
  })
  .get('/api/content/iat-pdf/:name', async (c) => {
    const name = c.req.param('name');
    const object = isIatPdf(name) ? await c.env.FILES.get(`mock-pdf/${name}.pdf`) : null;
    if (!object) throw new ApiError(404, 'not_found', 'This test has no PDF yet.');
    const file =
      name === IAT_BOOK
        ? 'IAT-mock-test-book-with-answers-KiwiTeach.pdf'
        : `IAT-mock-test-${name.split('-').pop()}-with-answers-KiwiTeach.pdf`;
    const download = c.req.query('download') === '1';
    return new Response(object.body, {
      headers: {
        'content-type': 'application/pdf',
        'content-disposition': `${download ? 'attachment' : 'inline'}; filename="${file}"`,
        'cache-control': 'private, max-age=3600',
        etag: object.httpEtag,
        'x-content-type-options': 'nosniff',
      },
    });
  });
