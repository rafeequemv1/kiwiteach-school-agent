import publishedPosts from '../../data/blog-posts.json';
import { FALLBACK_BLOG_POSTS } from './demoPosts';
import { EDITORIAL_POSTS, mergeWithEditorial } from './editorialPosts';
import type { BlogPost } from './types';

/**
 * Published posts, moved from Supabase into the site's own data
 * (src/data/blog-posts.json, written by scripts/supabase-export/site-data.mjs).
 * An empty list falls back to a single offline article, as before.
 *
 * Posts written in the app's Admin page come from the Worker
 * (/api/public/blog, decision 0022); one with the same slug as a post here wins.
 */
const POSTS = publishedPosts as unknown as BlogPost[];

/** A post as the Worker sends it; `html` is already rendered and escaped there. */
type ApiPost = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  tags: string[];
  coverImageUrl: string | null;
  coverAlt: string;
  authorName: string;
  seoTitle: string;
  seoDescription: string;
  publishedAt: number | null;
  html?: string;
  faqs?: { question: string; answer: string }[];
};

function fromApi(p: ApiPost): BlogPost {
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    excerpt: p.excerpt || null,
    content: p.html ?? '',
    category: p.category,
    cover_image_url: p.coverImageUrl,
    cover_alt: p.coverAlt || null,
    author_name: p.authorName,
    published_at: p.publishedAt === null ? null : new Date(p.publishedAt * 1000).toISOString(),
    published: true,
    meta_title: p.seoTitle || null,
    meta_description: p.seoDescription || null,
    canonical_path: `/blog/${p.slug}`,
    faqs: p.faqs ?? null,
    keywords: p.tags.length ? p.tags.join(', ') : null,
  };
}

async function getJson<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(path, { headers: { accept: 'application/json' } });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null; // Offline or no Worker (vite dev without the API): the built-in posts only.
  }
}

let listRequest: Promise<BlogPost[]> | null = null;
function dbPosts(): Promise<BlogPost[]> {
  listRequest ??= getJson<{ posts: ApiPost[] }>('/api/public/blog').then(
    (body) => body?.posts.map(fromApi) ?? [],
  );
  return listRequest;
}

export async function fetchPublishedPosts(): Promise<BlogPost[]> {
  const fromDb = await dbPosts();
  const seen = new Set(fromDb.map((p) => p.slug));
  const local = (POSTS.length ? POSTS : FALLBACK_BLOG_POSTS).filter((p) => !seen.has(p.slug));
  return mergeWithEditorial([...fromDb, ...local]);
}

export async function fetchPostBySlug(slug: string): Promise<BlogPost | null> {
  const body = await getJson<{ post: ApiPost }>(`/api/public/blog/${encodeURIComponent(slug)}`);
  if (body) return fromApi(body.post);
  return POSTS.find((p) => p.slug === slug) ?? localPost(slug);
}

function localPost(slug: string): BlogPost | null {
  return (
    EDITORIAL_POSTS.find((p) => p.slug === slug) ||
    FALLBACK_BLOG_POSTS.find((p) => p.slug === slug) ||
    null
  );
}
