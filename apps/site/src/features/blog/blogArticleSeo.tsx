import { Helmet } from 'react-helmet-async';
import { getDefaultOgImageUrl, getSiteOrigin, PRODUCTION_SITE_ORIGIN } from './siteUrl';
import type { BlogFaqItem, BlogPost } from './types';

/** Title, description, canonical URL and share image of an article page. */
export type BlogSeo = {
  canonical: string;
  title: string;
  description: string;
  image: string;
  path: string;
};

/** schema.org JSON-LD for an article (BlogPosting, breadcrumbs and FAQ). */
export function buildBlogStructuredData(
  post: BlogPost | null,
  seo: BlogSeo | null,
  faqs: BlogFaqItem[],
) {
  if (!post || !seo?.canonical) return null;
  const origin = getSiteOrigin();
  const imageUrls = [post.og_image_url, post.cover_image_url]
    .map((u) => (u || '').trim())
    .filter(Boolean);
  const site = origin || PRODUCTION_SITE_ORIGIN;
  const blogPosting: Record<string, unknown> = {
    '@type': 'BlogPosting',
    headline: post.title,
    description: seo.description,
    datePublished: post.published_at || undefined,
    author: {
      '@type': 'Organization',
      name: post.author_name || 'KiwiTeach',
    },
    publisher: {
      '@type': 'Organization',
      name: 'KiwiTeach',
      url: site,
      logo: { '@type': 'ImageObject', url: `${site}/favicon.svg` },
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': seo.canonical,
    },
  };
  const resolvedImages = imageUrls.map((u) =>
    u.startsWith('http') ? u : origin ? `${origin}${u.startsWith('/') ? u : `/${u}`}` : u,
  );
  const abs = (u: string) =>
    u.startsWith('http') ? u : `${site}${u.startsWith('/') ? u : `/${u}`}`;
  const figures = (post.images || []).map((im) => ({
    '@type': 'ImageObject',
    contentUrl: abs(im.src),
    url: abs(im.src),
    caption: im.caption,
    description: im.alt,
    width: im.width,
    height: im.height,
  }));
  blogPosting.image =
    resolvedImages.length || figures.length
      ? [...resolvedImages, ...figures]
      : [getDefaultOgImageUrl()];
  const graph: Record<string, unknown>[] = [blogPosting];
  if (faqs.length > 0) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: faqs.map((f) => ({
        '@type': 'Question',
        name: f.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: f.answer,
        },
      })),
    });
  }
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': graph,
  });
}

/** Head tags for an article: title, description, canonical, Open Graph and Twitter. */
export function BlogArticleHelmet({ seo, post }: { seo: BlogSeo | null; post: BlogPost }) {
  return (
    <>
      {seo && (
        <Helmet>
          <title>{seo.title}</title>
          <meta name="description" content={seo.description} />
          {post.keywords ? <meta name="keywords" content={post.keywords} /> : null}
          <link rel="canonical" href={seo.canonical} />
          <link rel="alternate" hrefLang="en-IN" href={seo.canonical} />
          <link rel="alternate" hrefLang="x-default" href={seo.canonical} />
          <link
            rel="alternate"
            type="text/plain"
            href={`${getSiteOrigin() || PRODUCTION_SITE_ORIGIN}/llms.txt`}
            title="KiwiTeach llms.txt"
          />
          <meta name="application-name" content="KiwiTeach" />
          <meta name="author" content={post.author_name || 'KiwiTeach Learning'} />
          <meta name="publisher" content="KiwiTeach Learning" />
          <meta name="language" content="en-IN" />
          <meta property="og:site_name" content="KiwiTeach" />
          <meta property="og:type" content="article" />
          <meta property="og:title" content={seo.title} />
          <meta property="og:description" content={seo.description} />
          <meta property="og:url" content={seo.canonical} />
          <meta property="og:image" content={seo.image} />
          <meta property="og:image:width" content="1200" />
          <meta property="og:image:height" content="630" />
          <meta property="og:locale" content="en_IN" />
          {post.published_at ? (
            <meta property="article:published_time" content={post.published_at} />
          ) : null}
          {post.category ? <meta property="article:section" content={post.category} /> : null}
          <meta name="twitter:card" content="summary_large_image" />
          <meta name="twitter:title" content={seo.title} />
          <meta name="twitter:description" content={seo.description} />
          <meta name="twitter:image" content={seo.image} />
          <meta
            name="robots"
            content="index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1"
          />
          <meta
            name="googlebot"
            content="index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1"
          />
        </Helmet>
      )}
    </>
  );
}
