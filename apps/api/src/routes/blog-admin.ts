import { constraintOf, type TenantDb } from '@kiwiteach/db';
import {
  AdminBlogQuery,
  BLOG_SLUG_RE,
  BLOG_WRITE_MAX_BYTES,
  BlogPostBody,
  BlogPostParams,
  BlogPublishBody,
  BlogSlugQuery,
  markdownToText,
  routes,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import type { AppEnv } from '../env';
import { ApiError, errorResponse } from '../errors';
import { BLOG_COLUMNS, type BlogRow, nowSeconds, purgeBlogCache, toBlogPost } from '../lib/blog';
import { asPlatform } from '../lib/tenant';
import { validate } from '../lib/validate';

/** Operators write, schedule, publish and take down blog posts (decision 0022). */

const OPERATOR = ['operator'] as const;
/** Publishing needs a title and a body of at least this many characters of text. */
const MIN_PUBLISH_TEXT = 20;

/** Post writes may be larger than the API's 64 KB default (app.ts exempts these paths). */
const writeLimit = bodyLimit({
  maxSize: BLOG_WRITE_MAX_BYTES,
  onError: (c) => errorResponse(c, new ApiError(413, 'payload_too_large', 'Request too large.')),
});

function findPost(db: TenantDb, postId: string): Promise<BlogRow | undefined> {
  return db.query
    .selectFrom('blog_posts')
    .select(BLOG_COLUMNS)
    .where('id', '=', postId)
    .executeTakeFirst();
}

async function mustFind(db: TenantDb, postId: string): Promise<BlogRow> {
  const row = await findPost(db, postId);
  if (!row) throw new ApiError(404, 'post_not_found', 'No such post.');
  return row;
}

const slugTaken = (err: unknown) => constraintOf(err)?.kind === 'unique';

function columns(body: BlogPostBody) {
  return {
    slug: body.slug,
    title: body.title,
    excerpt: body.excerpt,
    body: body.body,
    category: body.category,
    tags: JSON.stringify(body.tags),
    cover_image_url: body.coverImageUrl,
    cover_alt: body.coverAlt,
    author_name: body.authorName,
    seo_title: body.seoTitle,
    seo_description: body.seoDescription,
    faqs: JSON.stringify(body.faqs),
  };
}

const SLUG_TAKEN = () => new ApiError(409, 'slug_taken', 'Another post already uses that address.');

export const blogAdminRoutes = new Hono<AppEnv>()
  .get(routes.adminBlogList.path, validate('query', AdminBlogQuery), async (c) => {
    const { status, q } = c.req.valid('query');
    const now = nowSeconds();
    const posts = await asPlatform(c, OPERATOR, async (db) => {
      let query = db.query
        .selectFrom('blog_posts')
        .select(BLOG_COLUMNS)
        .orderBy('updated_at', 'desc')
        .limit(500);
      if (q) query = query.where('title', 'like', `%${q.replace(/[%_]/g, '')}%`);
      const rows = await query.execute();
      return rows
        .map((row) => toBlogPost(row, now))
        .filter((p) => !status || p.status === status)
        .map(({ body: _body, faqs: _faqs, ...summary }) => summary);
    });
    return c.json(routes.adminBlogList.response.parse({ posts }));
  })

  .get(routes.adminBlogSlug.path, validate('query', BlogSlugQuery), async (c) => {
    const { slug: raw, postId } = c.req.valid('query');
    const slug = raw.trim().toLowerCase();
    const valid = slug.length > 0 && slug.length <= 120 && BLOG_SLUG_RE.test(slug);
    const available = await asPlatform(c, OPERATOR, async (db) => {
      if (!valid) return false;
      const row = await db.query
        .selectFrom('blog_posts')
        .select('id')
        .where('slug', '=', slug)
        .executeTakeFirst();
      return !row || row.id === postId;
    });
    return c.json(routes.adminBlogSlug.response.parse({ available, valid }));
  })

  .get(routes.adminBlogPost.path, validate('param', BlogPostParams), async (c) => {
    const { postId } = c.req.valid('param');
    const row = await asPlatform(c, OPERATOR, (db) => mustFind(db, postId));
    return c.json(routes.adminBlogPost.response.parse({ post: toBlogPost(row) }));
  })

  .post(routes.createBlogPost.path, writeLimit, validate('json', BlogPostBody), async (c) => {
    const body = c.req.valid('json');
    const id = crypto.randomUUID();
    const row = await asPlatform(c, OPERATOR, async (db) => {
      try {
        await db.query
          .insertInto('blog_posts')
          .values({ id, ...columns(body), created_by: c.var.user.id })
          .execute();
      } catch (err) {
        if (slugTaken(err)) throw SLUG_TAKEN();
        throw err;
      }
      return mustFind(db, id);
    });
    return c.json(routes.createBlogPost.response.parse({ post: toBlogPost(row) }));
  })

  .patch(
    routes.editBlogPost.path,
    writeLimit,
    validate('param', BlogPostParams),
    validate('json', BlogPostBody),
    async (c) => {
      const { postId } = c.req.valid('param');
      const body = c.req.valid('json');
      const [before, row] = await asPlatform(c, OPERATOR, async (db) => {
        const was = await mustFind(db, postId);
        try {
          await db.query
            .updateTable('blog_posts')
            .set({ ...columns(body), updated_at: nowSeconds() })
            .where('id', '=', postId)
            .execute();
        } catch (err) {
          if (slugTaken(err)) throw SLUG_TAKEN();
          throw err;
        }
        return [was, await mustFind(db, postId)] as const;
      });
      if (before.status !== 'draft') await purgeBlogCache([before.slug, row.slug]);
      return c.json(routes.editBlogPost.response.parse({ post: toBlogPost(row) }));
    },
  )

  .post(
    routes.publishBlogPost.path,
    validate('param', BlogPostParams),
    validate('json', BlogPublishBody),
    async (c) => {
      const { postId } = c.req.valid('param');
      const { publishAt } = c.req.valid('json');
      const now = nowSeconds();
      const row = await asPlatform(c, OPERATOR, async (db) => {
        const was = await mustFind(db, postId);
        if (!was.title.trim() || markdownToText(was.body).length < MIN_PUBLISH_TEXT) {
          throw new ApiError(400, 'post_too_short', 'Add a title and a body before publishing.');
        }
        const scheduled = publishAt !== null && publishAt > now;
        // Republishing keeps the first publication date, as the old app did.
        const at = scheduled
          ? publishAt
          : was.status === 'published' && was.published_at !== null
            ? was.published_at
            : (publishAt ?? now);
        await db.query
          .updateTable('blog_posts')
          .set({
            status: scheduled ? 'scheduled' : 'published',
            published_at: at,
            updated_at: now,
          })
          .where('id', '=', postId)
          .execute();
        return mustFind(db, postId);
      });
      await purgeBlogCache([row.slug]);
      return c.json(routes.publishBlogPost.response.parse({ post: toBlogPost(row, now) }));
    },
  )

  .post(routes.unpublishBlogPost.path, validate('param', BlogPostParams), async (c) => {
    const { postId } = c.req.valid('param');
    const row = await asPlatform(c, OPERATOR, async (db) => {
      await mustFind(db, postId);
      await db.query
        .updateTable('blog_posts')
        .set({ status: 'draft', published_at: null, updated_at: nowSeconds() })
        .where('id', '=', postId)
        .execute();
      return mustFind(db, postId);
    });
    await purgeBlogCache([row.slug]);
    return c.json(routes.unpublishBlogPost.response.parse({ post: toBlogPost(row) }));
  })

  .delete(routes.deleteBlogPost.path, validate('param', BlogPostParams), async (c) => {
    const { postId } = c.req.valid('param');
    const slug = await asPlatform(c, OPERATOR, async (db) => {
      const was = await mustFind(db, postId);
      await db.query.deleteFrom('blog_posts').where('id', '=', postId).execute();
      return was.slug;
    });
    await purgeBlogCache([slug]);
    return c.json(routes.deleteBlogPost.response.parse({ ok: true }));
  });
