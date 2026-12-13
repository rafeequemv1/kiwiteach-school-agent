import type { BlogPost } from './types';

/**
 * Built-in posts shown when src/data/blog-posts.json is empty. Empty for now:
 * the old articles were removed and new ones will be added as data entries
 * (here, in blog-posts.json or in editorialPosts.json), each with its
 * pre-rendered page under public/blog/<slug>.
 */
export const FALLBACK_BLOG_POSTS: BlogPost[] = [];
