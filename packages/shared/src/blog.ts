import * as z from 'zod';
import type { RouteSpec } from './contract';

/**
 * The blog (decision 0022): operators write posts in Markdown in the app's
 * Admin page; published posts appear on the public site next to the posts
 * kept in the site's own files.
 */

/** The public site's canonical address (the static pages use the same). */
export const BLOG_SITE_ORIGIN = 'https://www.kiwiteach.com';

export const BLOG_STATUSES = ['draft', 'scheduled', 'published'] as const;
export type BlogStatus = (typeof BLOG_STATUSES)[number];

export const BLOG_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const BLOG_BODY_MAX = 100_000;
/** Upload limit for a cover or body image. */
export const BLOG_IMAGE_MAX_BYTES = 2 * 1024 * 1024;
export const BLOG_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
export const BLOG_IMAGE_PATH = '/api/admin/blog/images';
/** Post writes may be larger than the API's usual 64 KB. */
export const BLOG_WRITE_MAX_BYTES = 256 * 1024;

const Ok = z.object({ ok: z.literal(true) });
const Text = (max: number) => z.string().trim().max(max);

export const BlogSlug = z
  .string()
  .trim()
  .toLowerCase()
  .min(1)
  .max(120)
  .regex(BLOG_SLUG_RE, 'Use lowercase letters, numbers and single hyphens.');

/** A cover image: an upload on this site (/files/...) or an https address. */
const ImageUrl = z
  .string()
  .trim()
  .max(2000)
  .refine(
    (u) => /^https:\/\/\S+$/i.test(u) || /^\/files\/[^\s]+$/.test(u),
    'Use an https address.',
  );

export const BlogFaq = z.object({ question: Text(300).min(1), answer: Text(2000).min(1) });

export const BlogPostBody = z.strictObject({
  slug: BlogSlug,
  title: Text(200).min(1),
  excerpt: Text(500).default(''),
  body: z.string().max(BLOG_BODY_MAX).default(''),
  category: Text(60).min(1).default('General'),
  tags: z.array(Text(40).min(1)).max(12).default([]),
  coverImageUrl: ImageUrl.nullable().default(null),
  coverAlt: Text(300).default(''),
  authorName: Text(120).min(1).default('KiwiTeach'),
  seoTitle: Text(200).default(''),
  seoDescription: Text(320).default(''),
  faqs: z.array(BlogFaq).max(20).default([]),
});
export type BlogPostBody = z.infer<typeof BlogPostBody>;

export const BlogPost = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  excerpt: z.string(),
  body: z.string(),
  category: z.string(),
  tags: z.array(z.string()),
  coverImageUrl: z.string().nullable(),
  coverAlt: z.string(),
  authorName: z.string(),
  seoTitle: z.string(),
  seoDescription: z.string(),
  faqs: z.array(z.object({ question: z.string(), answer: z.string() })),
  /** A scheduled post whose time has come reads as published. */
  status: z.enum(BLOG_STATUSES),
  /** Unix seconds; null for a draft. */
  publishedAt: z.number().nullable(),
  updatedAt: z.number(),
});
export type BlogPost = z.infer<typeof BlogPost>;

export const BlogPostSummary = BlogPost.omit({ body: true, faqs: true });
export type BlogPostSummary = z.infer<typeof BlogPostSummary>;

export const AdminBlogQuery = z.object({
  status: z.enum(BLOG_STATUSES).optional(),
  q: z.string().trim().max(100).optional(),
});
export const BlogPostParams = z.object({ postId: z.string().min(1).max(64) });
export const BlogSlugQuery = z.object({
  slug: z.string().max(200),
  /** The post being edited, which may keep its own slug. */
  postId: z.string().max(64).optional(),
});
export const BlogPublishBody = z.strictObject({
  /** Unix seconds. Omitted or in the past: publish now; in the future: schedule. */
  publishAt: z.number().int().min(0).max(4_102_444_800).nullable().default(null),
});

export const AdminBlogListResponse = z.object({ posts: z.array(BlogPostSummary) });
export const BlogPostResponse = z.object({ post: BlogPost });
export const BlogSlugResponse = z.object({ available: z.boolean(), valid: z.boolean() });
export const BlogImageResponse = z.object({ url: z.string() });

/** What the public site gets: the body already rendered to safe HTML. */
export const PublicBlogPost = BlogPost.omit({ body: true, status: true }).extend({
  html: z.string(),
});
export type PublicBlogPost = z.infer<typeof PublicBlogPost>;
export const PublicBlogListResponse = z.object({
  posts: z.array(BlogPostSummary.omit({ status: true })),
});
export const PublicBlogPostResponse = z.object({ post: PublicBlogPost });
export const PublicBlogParams = z.object({ slug: z.string().min(1).max(200) });

const BASE = '/api/admin/blog';

export const blogRoutes = {
  adminBlogList: {
    method: 'GET',
    path: BASE,
    query: AdminBlogQuery,
    response: AdminBlogListResponse,
  },
  adminBlogSlug: {
    method: 'GET',
    path: `${BASE}/slug-check`,
    query: BlogSlugQuery,
    response: BlogSlugResponse,
  },
  adminBlogPost: { method: 'GET', path: `${BASE}/:postId`, response: BlogPostResponse },
  createBlogPost: { method: 'POST', path: BASE, body: BlogPostBody, response: BlogPostResponse },
  editBlogPost: {
    method: 'PATCH',
    path: `${BASE}/:postId`,
    body: BlogPostBody,
    response: BlogPostResponse,
  },
  publishBlogPost: {
    method: 'POST',
    path: `${BASE}/:postId/publish`,
    body: BlogPublishBody,
    response: BlogPostResponse,
  },
  unpublishBlogPost: {
    method: 'POST',
    path: `${BASE}/:postId/unpublish`,
    response: BlogPostResponse,
  },
  deleteBlogPost: { method: 'DELETE', path: `${BASE}/:postId`, response: Ok },
  publicBlogList: { method: 'GET', path: '/api/public/blog', response: PublicBlogListResponse },
  publicBlogPost: {
    method: 'GET',
    path: '/api/public/blog/:slug',
    response: PublicBlogPostResponse,
  },
} as const satisfies Record<string, RouteSpec>;
