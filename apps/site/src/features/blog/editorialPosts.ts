import posts from './editorialPosts.json';
// @ts-expect-error plain JS helper shared with the static page generator
import { fullArticleHtml } from './editorialSources.mjs';
import type { BlogPost } from './types';

export type EditorialSource = {
  title: string;
  publisher: string;
  url: string;
  date?: string;
  note?: string;
};
type EditorialPost = Omit<BlogPost, 'content'> & {
  content: string;
  reviewed_at: string;
  sources: EditorialSource[];
};

/**
 * Fact-checked articles kept in the repo (reviewable in pull requests). They are merged with
 * the posts written in the app (D1 `blog_posts`, via /api/public/blog); a post there with the
 * same slug takes precedence.
 */
export const EDITORIAL_POSTS: BlogPost[] = (posts as EditorialPost[]).map((p) => ({
  ...p,
  published: true,
  canonical_path: `/blog/${p.slug}`,
  content: fullArticleHtml(p) as string,
}));

export function mergeWithEditorial(dbPosts: BlogPost[]): BlogPost[] {
  const seen = new Set(dbPosts.map((p) => p.slug));
  return [...dbPosts, ...EDITORIAL_POSTS.filter((p) => !seen.has(p.slug))].sort(
    (a, b) => new Date(b.published_at || 0).getTime() - new Date(a.published_at || 0).getTime(),
  );
}
