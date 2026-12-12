import publishedPosts from '../../data/blog-posts.json';
import { FALLBACK_BLOG_POSTS } from './demoPosts';
import { EDITORIAL_POSTS, mergeWithEditorial } from './editorialPosts';
import type { BlogPost } from './types';

/**
 * Published posts, moved from Supabase into the site's own data
 * (src/data/blog-posts.json, written by scripts/supabase-export/site-data.mjs),
 * plus the fact-checked editorial posts. The blog is static (decision 0022).
 * An empty list falls back to a single offline article, as before.
 */
const POSTS = publishedPosts as unknown as BlogPost[];

export async function fetchPublishedPosts(): Promise<BlogPost[]> {
  return mergeWithEditorial(POSTS.length ? POSTS : FALLBACK_BLOG_POSTS);
}

export async function fetchPostBySlug(slug: string): Promise<BlogPost | null> {
  return POSTS.find((p) => p.slug === slug) ?? localPost(slug);
}

function localPost(slug: string): BlogPost | null {
  return (
    EDITORIAL_POSTS.find((p) => p.slug === slug) ||
    FALLBACK_BLOG_POSTS.find((p) => p.slug === slug) ||
    null
  );
}
