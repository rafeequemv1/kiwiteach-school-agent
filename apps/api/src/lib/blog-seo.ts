import { BLOG_SITE_ORIGIN, escapeHtml, type PublicBlogPost } from '@kiwiteach/shared';
import type { PublicSummary } from './blog';

/**
 * What search engines see for a blog post kept in D1 (decision 0022): the
 * head tags (title, description, canonical, Open Graph, Twitter, JSON-LD) and
 * the article itself inside #root, before any script runs. Every value is
 * escaped for where it goes: attributes and text with escapeHtml, JSON-LD
 * with jsonForScript, URLs in the sitemap as XML.
 */

const DEFAULT_IMAGE = `${BLOG_SITE_ORIGIN}/og-default.png`;

export const postUrl = (slug: string) => `${BLOG_SITE_ORIGIN}/blog/${encodeURIComponent(slug)}`;

const absolute = (url: string | null) =>
  !url ? DEFAULT_IMAGE : url.startsWith('/') ? `${BLOG_SITE_ORIGIN}${url}` : url;

const iso = (seconds: number | null) =>
  seconds === null ? undefined : new Date(seconds * 1000).toISOString();

const textOf = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();

export function postTitle(post: Pick<PublicBlogPost, 'seoTitle' | 'title'>): string {
  return post.seoTitle || `${post.title} | KiwiTeach`;
}

export function postDescription(post: PublicBlogPost): string {
  const text = post.seoDescription || post.excerpt || textOf(post.html);
  return text.length > 160 ? `${text.slice(0, 157).trimEnd()}...` : text;
}

/** JSON for an inline <script>: no "<", ">", "&" or line separators can end it early. */
export function jsonForScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function postStructuredData(post: PublicBlogPost): string {
  const url = postUrl(post.slug);
  const graph: Record<string, unknown>[] = [
    {
      '@type': 'BlogPosting',
      '@id': `${url}#article`,
      headline: post.title,
      description: postDescription(post),
      url,
      mainEntityOfPage: url,
      inLanguage: 'en-IN',
      datePublished: iso(post.publishedAt),
      dateModified: iso(post.updatedAt),
      image: [absolute(post.coverImageUrl)],
      keywords: post.tags.length ? post.tags.join(', ') : undefined,
      articleSection: post.category,
      author: { '@type': 'Organization', name: post.authorName },
      publisher: {
        '@type': 'Organization',
        '@id': `${BLOG_SITE_ORIGIN}/#organization`,
        name: 'KiwiTeach',
        url: `${BLOG_SITE_ORIGIN}/`,
        logo: { '@type': 'ImageObject', url: `${BLOG_SITE_ORIGIN}/favicon.svg` },
      },
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${BLOG_SITE_ORIGIN}/` },
        { '@type': 'ListItem', position: 2, name: 'Blog', item: `${BLOG_SITE_ORIGIN}/blog` },
        { '@type': 'ListItem', position: 3, name: post.title, item: url },
      ],
    },
  ];
  if (post.faqs.length > 0) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: post.faqs.map((f) => ({
        '@type': 'Question',
        name: f.question,
        acceptedAnswer: { '@type': 'Answer', text: f.answer },
      })),
    });
  }
  return jsonForScript({ '@context': 'https://schema.org', '@graph': graph });
}

export function postHeadTags(post: PublicBlogPost): string {
  const title = escapeHtml(postTitle(post));
  const description = escapeHtml(postDescription(post));
  const url = escapeHtml(postUrl(post.slug));
  const image = escapeHtml(absolute(post.coverImageUrl));
  const meta = (attr: 'name' | 'property', key: string, value: string) =>
    `<meta ${attr}="${key}" content="${value}" />`;
  const robots = 'index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1';
  const published = iso(post.publishedAt);
  return [
    `<title>${title}</title>`,
    meta('name', 'description', description),
    post.tags.length ? meta('name', 'keywords', escapeHtml(post.tags.join(', '))) : '',
    `<link rel="canonical" href="${url}" />`,
    `<link rel="alternate" hreflang="en-IN" href="${url}" />`,
    `<link rel="alternate" hreflang="x-default" href="${url}" />`,
    meta('name', 'robots', robots),
    meta('name', 'googlebot', robots),
    meta('name', 'author', escapeHtml(post.authorName)),
    meta('property', 'og:site_name', 'KiwiTeach'),
    meta('property', 'og:type', 'article'),
    meta('property', 'og:title', title),
    meta('property', 'og:description', description),
    meta('property', 'og:url', url),
    meta('property', 'og:image', image),
    meta('property', 'og:locale', 'en_IN'),
    published ? meta('property', 'article:published_time', published) : '',
    meta('property', 'article:modified_time', iso(post.updatedAt) ?? ''),
    meta('property', 'article:section', escapeHtml(post.category)),
    meta('name', 'twitter:card', 'summary_large_image'),
    meta('name', 'twitter:title', title),
    meta('name', 'twitter:description', description),
    meta('name', 'twitter:image', image),
    `<script type="application/ld+json">${postStructuredData(post)}</script>`,
  ]
    .filter(Boolean)
    .join('\n    ');
}

/** The article as plain HTML, for #root until the site's script takes over. */
export function postBodyHtml(post: PublicBlogPost): string {
  const date = iso(post.publishedAt);
  const cover = post.coverImageUrl
    ? `<img src="${escapeHtml(post.coverImageUrl)}" alt="${escapeHtml(post.coverAlt || post.title)}" width="1200" height="630" />`
    : '';
  const faqs = post.faqs.length
    ? `<section><h2>Frequently asked questions</h2><dl>${post.faqs
        .map((f) => `<dt>${escapeHtml(f.question)}</dt><dd>${escapeHtml(f.answer)}</dd>`)
        .join('')}</dl></section>`
    : '';
  return `<article>
      <nav aria-label="Primary navigation"><a href="/">Home</a> <a href="/blog">Blog</a></nav>
      ${cover}
      <header><p>${escapeHtml(post.category)}${date ? ` · <time datetime="${date}">${date.slice(0, 10)}</time>` : ''}</p>
      <h1>${escapeHtml(post.title)}</h1>
      <p>By ${escapeHtml(post.authorName)}</p></header>
      <main>${post.html}</main>
      ${faqs}
    </article>`;
}

/** The selectors whose tags the post's own replace in the site's shell page. */
const REPLACED_HEAD = [
  'title',
  'meta[name="description"]',
  'meta[name="keywords"]',
  'meta[name="author"]',
  'meta[name="robots"]',
  'meta[name="googlebot"]',
  'link[rel="canonical"]',
  'link[hreflang]',
  'meta[property^="og:"]',
  'meta[property^="article:"]',
  'meta[name^="twitter:"]',
  'script[type="application/ld+json"]',
];

/** A shell for when the built site is not there (tests, a broken build). */
export const FALLBACK_SHELL = `<!DOCTYPE html>
<html lang="en-IN"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /></head>
<body><div id="root"></div></body></html>`;

/** The site's page with the post's head tags and article in it. */
export function rewritePostPage(shell: Response, post: PublicBlogPost): Response {
  let rewriter = new HTMLRewriter();
  for (const selector of REPLACED_HEAD) {
    rewriter = rewriter.on(`head ${selector}`, { element: (e) => void e.remove() });
  }
  return rewriter
    .on('head', { element: (e) => void e.append(postHeadTags(post), { html: true }) })
    .on('#root', { element: (e) => void e.setInnerContent(postBodyHtml(post), { html: true }) })
    .transform(shell);
}

/**
 * The static /blog page with the database's posts added to its list. A post
 * that replaces a static one keeps the static link, with its own title.
 */
export function rewriteBlogIndex(page: Response, posts: readonly PublicSummary[]): Response {
  const seen = new Set<string>();
  const byUrl = new Map(posts.map((p) => [postUrl(p.slug), p]));
  let done = false;
  return new HTMLRewriter()
    .on('main li a[href]', {
      element: (a) => {
        const post = byUrl.get(a.getAttribute('href') ?? '');
        if (!post) return;
        seen.add(post.slug);
        a.setInnerContent(post.title);
      },
    })
    .on('main ul', {
      element: (ul) => {
        ul.onEndTag((end) => {
          if (done) return;
          done = true;
          const items = posts
            .filter((p) => !seen.has(p.slug))
            .map(
              (p) => `<li><a href="${escapeHtml(postUrl(p.slug))}">${escapeHtml(p.title)}</a></li>`,
            )
            .join('');
          end.before(items, { html: true });
        });
      },
    })
    .transform(page);
}

export const EMPTY_SITEMAP = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
</urlset>
`;

/** The static sitemap with an entry for each database post it does not list yet. */
export function mergeSitemap(xml: string, posts: readonly PublicSummary[]): string {
  const entries = posts
    .filter((p) => !xml.includes(`<loc>${escapeHtml(postUrl(p.slug))}</loc>`))
    .map((p) => {
      const lastmod = new Date(Math.max(p.updatedAt, p.publishedAt ?? 0) * 1000)
        .toISOString()
        .slice(0, 10);
      return `  <url>\n    <loc>${escapeHtml(postUrl(p.slug))}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.7</priority>\n  </url>\n`;
    })
    .join('');
  if (!entries) return xml;
  const end = xml.lastIndexOf('</urlset>');
  return end < 0 ? xml : `${xml.slice(0, end)}${entries}${xml.slice(end)}`;
}
