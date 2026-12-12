import type { BlogPostsTable, TenantDb } from '@kiwiteach/db';
import {
  type BlogPost,
  type BlogStatus,
  type PublicBlogPost,
  renderBlogMarkdown,
} from '@kiwiteach/shared';
import type { Context } from 'hono';
import type { Selectable } from 'kysely';
import type { AppEnv } from '../env';
import { asVisitor } from './tenant';

/** Blog posts (decision 0022): rows to contract shapes, the public reads and their cache. */

export type BlogRow = Selectable<BlogPostsTable>;
type Ctx = Context<AppEnv>;

export const BLOG_COLUMNS = [
  'id',
  'slug',
  'title',
  'excerpt',
  'body',
  'category',
  'tags',
  'cover_image_url',
  'cover_alt',
  'author_name',
  'seo_title',
  'seo_description',
  'faqs',
  'status',
  'published_at',
  'created_by',
  'created_at',
  'updated_at',
] as const;

/** The list leaves out the bodies (up to 100 KB each). */
const LIST_COLUMNS = BLOG_COLUMNS.filter(
  (c): c is Exclude<(typeof BLOG_COLUMNS)[number], 'body' | 'faqs'> => c !== 'body' && c !== 'faqs',
);

export const nowSeconds = () => Math.floor(Date.now() / 1000);

function jsonArray(text: string): unknown[] {
  try {
    const value: unknown = JSON.parse(text);
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

/** A scheduled post whose time has come is published. */
export function effectiveStatus(
  row: Pick<BlogRow, 'status' | 'published_at'>,
  now: number,
): BlogStatus {
  if (row.status === 'scheduled' && row.published_at !== null && row.published_at <= now) {
    return 'published';
  }
  return row.status;
}

export function toBlogPost(row: BlogRow, now = nowSeconds()): BlogPost {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt,
    body: row.body,
    category: row.category,
    tags: jsonArray(row.tags).filter((t): t is string => typeof t === 'string'),
    coverImageUrl: row.cover_image_url,
    coverAlt: row.cover_alt,
    authorName: row.author_name,
    seoTitle: row.seo_title,
    seoDescription: row.seo_description,
    faqs: jsonArray(row.faqs).flatMap((f) => {
      const item = f as { question?: unknown; answer?: unknown };
      return typeof item?.question === 'string' && typeof item.answer === 'string'
        ? [{ question: item.question, answer: item.answer }]
        : [];
    }),
    status: effectiveStatus(row, now),
    publishedAt: row.published_at,
    updatedAt: row.updated_at,
  };
}

export function toPublicPost(row: BlogRow): PublicBlogPost {
  const { body, status: _status, ...rest } = toBlogPost(row);
  return { ...rest, html: renderBlogMarkdown(body) };
}

const PUBLIC_STATUSES = ['published', 'scheduled'] as const;

/** Posts anyone may read now: published, or scheduled for a time that has passed. */
function publicPosts(db: TenantDb, now: number) {
  return db.query
    .selectFrom('blog_posts')
    .where('status', 'in', PUBLIC_STATUSES)
    .where('published_at', '<=', now);
}

// ---- Cache --------------------------------------------------------------------------
// Public reads go through the Cache API under a fixed internal address, so a
// publish from any hostname clears the same entries. Cache.delete reaches only
// this data centre; elsewhere an entry lives at most BLOG_CACHE_SECONDS.

export const BLOG_CACHE_SECONDS = 300;
const CACHE_ORIGIN = 'https://blog-cache.kiwiteach.internal';
const cacheKey = (name: string) => new Request(`${CACHE_ORIGIN}/${encodeURIComponent(name)}`);
const LIST_KEY = 'list';
const postKey = (slug: string) => `post:${slug}`;

async function cachedJson<T>(c: Ctx, name: string, build: () => Promise<T>): Promise<T> {
  const cache = typeof caches === 'undefined' ? undefined : caches.default;
  const key = cacheKey(name);
  const hit = await cache?.match(key);
  if (hit) return (await hit.json()) as T;
  const value = await build();
  if (cache) {
    const stored = new Response(JSON.stringify(value), {
      headers: {
        'content-type': 'application/json',
        'cache-control': `public, max-age=${BLOG_CACHE_SECONDS}`,
      },
    });
    c.executionCtx.waitUntil(cache.put(key, stored));
  }
  return value;
}

/** Clears the cached list and the given posts after an operator's change. */
export async function purgeBlogCache(slugs: readonly string[]): Promise<void> {
  if (typeof caches === 'undefined') return;
  const cache = caches.default;
  await Promise.all([LIST_KEY, ...slugs.map(postKey)].map((name) => cache.delete(cacheKey(name))));
}

export type PublicSummary = Omit<PublicBlogPost, 'html' | 'faqs'>;

/** Every public post, newest first, without bodies. */
export function publicBlogList(c: Ctx): Promise<PublicSummary[]> {
  return cachedJson(c, LIST_KEY, () =>
    asVisitor(c, async (db) => {
      const rows = await publicPosts(db, nowSeconds())
        .select(LIST_COLUMNS)
        .orderBy('published_at', 'desc')
        .limit(500)
        .execute();
      return rows.map((row) => {
        const {
          html: _html,
          faqs: _faqs,
          ...summary
        } = toPublicPost({ ...row, body: '', faqs: '[]' });
        return summary;
      });
    }),
  );
}

/** One public post with its rendered body, or null. */
export function publicBlogPost(c: Ctx, slug: string): Promise<PublicBlogPost | null> {
  return cachedJson(c, postKey(slug), () =>
    asVisitor(c, async (db) => {
      const row = await publicPosts(db, nowSeconds())
        .select(BLOG_COLUMNS)
        .where('slug', '=', slug)
        .executeTakeFirst();
      return row ? toPublicPost(row) : null;
    }),
  );
}
