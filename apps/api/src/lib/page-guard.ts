import type { TenantDb } from '@kiwiteach/db';
import type { Context } from 'hono';
import { createMiddleware } from 'hono/factory';
import type { AppEnv } from '../env';
import { cached, forget } from '../platform/cache';
import { databaseUnavailable } from './d1';
import { chapterIndex as readChapterIndex, yearCounts as readYearCounts } from './pyq-public';
import { asVisitor } from './tenant';

/**
 * Keeps the public pages up when a search engine opens hundreds of them at
 * once. Pages not in the edge cache all read D1, which then answers
 * "overloaded"; a crawler that gets 503s slows down and drops pages. So page
 * reads are tried again, the counts every page shares are read once a minute,
 * and a page that still cannot be built is served from its last good copy.
 */

const RETRY_MS = [120, 400, 1000];
const COUNTS_TTL_MS = 60_000;
/** How long a last good copy is kept, used only when the database is busy. */
const SPARE_CACHE = 'public, max-age=604800';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Runs a read again when the database was busy; any other error is thrown at once. */
export async function withDbRetry<T>(
  read: () => Promise<T>,
  waits: readonly number[] = RETRY_MS,
): Promise<T> {
  for (const wait of waits) {
    try {
      return await read();
    } catch (err) {
      if (!databaseUnavailable(err)) throw err;
      // A random part keeps pages that failed together from asking together.
      await sleep(wait * (0.5 + Math.random()));
    }
  }
  return read();
}

/** Database access for a public page: a visitor's, tried again when the database is busy. */
export function forPage<T>(c: Context<AppEnv>, fn: (db: TenantDb) => Promise<T>): Promise<T> {
  return withDbRetry(() => asVisitor(c, fn));
}

/** Forgets one exam's chapter counts, for tests that add questions. */
export const forgetChapterIndex = (exam: string) => forget(`page-chapter-index:${exam}`);

/** Questions per chapter and year, shared by the hubs and chapter pages. */
export const chapterIndex = (db: TenantDb, exam: string) =>
  cached(`page-chapter-index:${exam}`, COUNTS_TTL_MS, () => readChapterIndex(db, exam));

/** The years with a published paper, shared by every past-paper page. */
export const yearCounts = (db: TenantDb, exam: string, min: number, max: number) =>
  cached(`page-year-counts:${exam}:${min}:${max}`, COUNTS_TTL_MS, () =>
    readYearCounts(db, exam, min, max),
  );

const edgeCache = () =>
  typeof caches === 'undefined' ? null : (caches as unknown as { default: Cache }).default;

function spareKey(url: string): Request {
  const { origin, pathname } = new URL(url);
  return new Request(`${origin}${pathname}?spare=1`);
}

/** On the pages the Worker writes: keeps a spare copy, and serves it when the database is busy. */
export const sparePages = createMiddleware<AppEnv>(async (c, next) => {
  await next();
  if (c.req.method !== 'GET') return;
  const cache = edgeCache();
  if (c.error) {
    if (!databaseUnavailable(c.error)) return;
    const spare = await cache?.match(spareKey(c.req.url));
    if (spare) {
      const headers = new Headers(spare.headers);
      headers.set('cache-control', 'public, max-age=60');
      c.res = undefined;
      c.res = new Response(spare.body, { headers });
    } else {
      c.res.headers.set('retry-after', '30');
    }
    return;
  }
  const html = c.res.headers.get('content-type')?.startsWith('text/html');
  // A page that came from the edge cache already has its spare.
  const fromCache = c.res.headers.get('cf-cache-status') === 'HIT';
  if (!cache || c.res.status !== 200 || !html || fromCache) return;
  const copy = new Response(c.res.clone().body, { headers: c.res.headers });
  copy.headers.set('cache-control', SPARE_CACHE);
  c.executionCtx.waitUntil(cache.put(spareKey(c.req.url), copy));
});
