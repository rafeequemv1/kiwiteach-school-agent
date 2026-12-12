import type { Generated } from 'kysely';

/** Blog posts written in the app (migration 0053). Times are Unix seconds. */
export interface BlogPostsTable {
  id: string;
  slug: string;
  title: string;
  excerpt: Generated<string>;
  /** Markdown. */
  body: Generated<string>;
  category: Generated<string>;
  /** JSON array of strings. */
  tags: Generated<string>;
  cover_image_url: string | null;
  cover_alt: Generated<string>;
  author_name: Generated<string>;
  seo_title: Generated<string>;
  seo_description: Generated<string>;
  /** JSON array of { question, answer }. */
  faqs: Generated<string>;
  status: Generated<'draft' | 'scheduled' | 'published'>;
  published_at: number | null;
  created_by: string | null;
  created_at: Generated<number>;
  updated_at: Generated<number>;
}

export interface BlogDB {
  blog_posts: BlogPostsTable;
}

export const BLOG_COLUMNS = {
  blog_posts: [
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
  ],
} as const;
