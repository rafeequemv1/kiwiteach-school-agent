import * as z from 'zod';
import { BlogFaq } from './blog';
import type { RouteSpec } from './contract';

/**
 * AI helpers in the operator's blog editor (decision 0022, Workers AI): a
 * Markdown draft from a topic, SEO title and description suggestions, and
 * FAQs from the article. Nothing is saved; the editor shows the suggestion
 * and the operator accepts it into the form.
 */

export const BlogAiDraftBody = z.strictObject({
  topic: z.string().trim().min(3).max(300),
  /** Extra direction, e.g. audience or length. */
  notes: z.string().trim().max(500).default(''),
});
export const BlogAiDraftResponse = z.object({ title: z.string(), body: z.string() });

export const BlogAiArticleBody = z.strictObject({
  title: z.string().trim().min(1).max(200),
  excerpt: z.string().trim().max(500).default(''),
  body: z.string().max(100_000).default(''),
});
export const BlogAiSeoResponse = z.object({
  seoTitle: z.string(),
  seoDescription: z.string(),
});
export const BlogAiFaqsResponse = z.object({ faqs: z.array(BlogFaq) });

export const blogAiRoutes = {
  blogAiDraft: {
    method: 'POST',
    path: '/api/admin/blog-ai/draft',
    body: BlogAiDraftBody,
    response: BlogAiDraftResponse,
  },
  blogAiSeo: {
    method: 'POST',
    path: '/api/admin/blog-ai/seo',
    body: BlogAiArticleBody,
    response: BlogAiSeoResponse,
  },
  blogAiFaqs: {
    method: 'POST',
    path: '/api/admin/blog-ai/faqs',
    body: BlogAiArticleBody,
    response: BlogAiFaqsResponse,
  },
} as const satisfies Record<string, RouteSpec>;
