import { ArrowLeft } from 'lucide-react';
import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { landingTheme } from '../landing/theme';
import { BlogArticleAside } from './BlogArticleAside';
import { fetchPostBySlug, fetchPublishedPosts } from './blogApi';
import { BlogArticleHelmet, buildBlogStructuredData } from './blogArticleSeo';
import {
  defaultBlogCanonicalPath,
  getAbsoluteSiteUrl,
  getDefaultOgImageUrl,
  getSiteOrigin,
  normalizeCanonicalPath,
} from './siteUrl';
import type { BlogFaqItem, BlogPost } from './types';

function normalizeFaqs(raw: unknown): BlogFaqItem[] {
  if (!raw) return [];
  const arr = Array.isArray(raw) ? raw : [];
  return arr
    .map((x) => {
      if (!x || typeof x !== 'object') return null;
      const q = String((x as { question?: unknown }).question ?? '').trim();
      const a = String((x as { answer?: unknown }).answer ?? '').trim();
      if (!q || !a) return null;
      return { question: q, answer: a };
    })
    .filter(Boolean) as BlogFaqItem[];
}

interface BlogArticlePageProps {
  slug: string;
  onBack: () => void;
  onSelectPost?: (slug: string) => void;
}

const BlogArticlePage: React.FC<BlogArticlePageProps> = ({ slug, onBack, onSelectPost }) => {
  const [post, setPost] = useState<BlogPost | null>(null);
  const [loading, setLoading] = useState(true);
  const [relatedPosts, setRelatedPosts] = useState<BlogPost[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const p = await fetchPostBySlug(slug);
      if (!cancelled) {
        setPost(p);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  useEffect(() => {
    if (!post) return;
    let cancelled = false;
    (async () => {
      const all = await fetchPublishedPosts();
      const sameCategory = all.filter((p) => p.slug !== post.slug && p.category === post.category);
      const other = all.filter((p) => p.slug !== post.slug);
      const merged = [...sameCategory, ...other].filter(
        (p, idx, arr) => arr.findIndex((x) => x.slug === p.slug) === idx,
      );
      if (!cancelled) setRelatedPosts(merged.slice(0, 4));
    })();
    return () => {
      cancelled = true;
    };
  }, [post]);

  const formatDate = (iso?: string | null) => {
    if (!iso) return '';
    try {
      return new Date(iso).toLocaleDateString(undefined, {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return '';
    }
  };

  const scrollToId = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const slugify = (s: string) =>
    s
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

  const faqs = useMemo(() => normalizeFaqs(post?.faqs), [post?.faqs]);

  const tocExtraItems = useMemo(() => {
    if (faqs.length === 0) return [] as { id: string; text: string; level: 2 | 3 }[];
    return [{ id: 'blog-faq-heading', text: 'Frequently asked questions', level: 2 as const }];
  }, [faqs]);

  const seo = useMemo(() => {
    if (!post) return null;
    const origin = getSiteOrigin();
    const path = normalizeCanonicalPath(post.canonical_path || defaultBlogCanonicalPath(post.slug));
    const canonical = getAbsoluteSiteUrl(path);
    const title = (post.meta_title || post.title).trim();
    const description =
      (post.meta_description || post.excerpt || '').trim() || `${post.title} — KiwiTeach journal`;
    const rawImg = (post.og_image_url || post.cover_image_url || '').trim();
    const image = rawImg
      ? rawImg.startsWith('http')
        ? rawImg
        : origin
          ? `${origin}${rawImg.startsWith('/') ? rawImg : `/${rawImg}`}`
          : rawImg
      : getDefaultOgImageUrl();
    return { canonical, title, description, image, path };
  }, [post]);

  const structuredData = useMemo(() => buildBlogStructuredData(post, seo, faqs), [post, seo, faqs]);

  const toc = useMemo(() => {
    if (!post?.content)
      return {
        items: [] as { id: string; text: string; level: 2 | 3 }[],
        html: post?.content || '',
      };
    const parser = new DOMParser();
    const doc = parser.parseFromString(post.content, 'text/html');
    const headings = Array.from(doc.body.querySelectorAll('h2, h3')) as HTMLElement[];
    const used = new Set<string>();

    const items: { id: string; text: string; level: 2 | 3 }[] = [];

    headings.forEach((h, idx) => {
      const text = (h.textContent || '').trim();
      if (!text) return;
      let id = h.getAttribute('id') || slugify(text);
      if (!id) id = `section-${idx + 1}`;
      let candidate = id;
      let i = 1;
      while (used.has(candidate)) {
        candidate = `${id}-${i++}`;
      }
      id = candidate;
      used.add(id);
      h.setAttribute('id', id);
      items.push({
        id,
        text,
        level: h.tagName.toLowerCase() === 'h3' ? 3 : 2,
      });
    });

    return { items, html: doc.body.innerHTML };
  }, [post?.content]);

  const tocAllItems = useMemo(() => [...toc.items, ...tocExtraItems], [toc.items, tocExtraItems]);

  const [activeTocId, setActiveTocId] = useState<string | null>(null);
  useEffect(() => {
    if (!post || tocAllItems.length === 0) return;
    const ids = tocAllItems.map((i) => i.id);
    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => !!el);
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort(
            (a, b) => a.target.getBoundingClientRect().top - b.target.getBoundingClientRect().top,
          );
        if (visible[0]?.target.id) setActiveTocId(visible[0].target.id);
      },
      { root: null, rootMargin: '-12% 0px -55% 0px', threshold: [0, 0.25, 0.5, 1] },
    );

    for (const el of elements) observer.observe(el);
    return () => observer.disconnect();
  }, [post, tocAllItems, toc.html]);

  useEffect(() => {
    if (tocAllItems.length && !activeTocId) setActiveTocId(tocAllItems[0].id);
  }, [tocAllItems, activeTocId]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/30 pt-20 sm:pt-24">
        <div
          className="size-10 animate-spin rounded-full border-2 border-muted border-t-primary"
          aria-hidden
        />
      </div>
    );
  }

  if (!post) {
    return (
      <div className="min-h-screen bg-muted/30 px-4 pt-20 text-center sm:px-6 sm:pt-24">
        <p className="mb-6 text-muted-foreground">Article not found.</p>
        <Button variant="link" className="font-semibold" onClick={onBack}>
          Back to journal
        </Button>
      </div>
    );
  }

  return (
    <article className="min-h-screen bg-muted/30 px-4 pb-24 pt-20 sm:px-6 sm:pt-24">
      <BlogArticleHelmet seo={seo} post={post} />
      {structuredData ? (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: structuredData }} />
      ) : null}
      <div className="mx-auto max-w-7xl">
        <Button
          variant="ghost"
          size="sm"
          className="-ml-2 mb-6 gap-2 text-muted-foreground hover:text-foreground"
          onClick={onBack}
        >
          <ArrowLeft className="size-4" aria-hidden />
          Journal
        </Button>

        <div className="flex flex-col gap-8 lg:flex-row lg:items-start lg:gap-10">
          <div className="min-w-0 max-w-3xl flex-1">
            {post.cover_image_url && (
              <Card className="mb-10 overflow-hidden border-border/80 shadow-xs">
                <CardContent className="p-0">
                  <img
                    src={post.cover_image_url}
                    alt={post.cover_alt || post.title}
                    width={1200}
                    height={630}
                    fetchPriority="high"
                    className="max-h-[420px] w-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                </CardContent>
              </Card>
            )}

            <header className="mb-12">
              <div className="mb-6 flex flex-wrap items-center gap-3">
                <Badge
                  variant="secondary"
                  className="text-[10px] font-semibold uppercase tracking-wider"
                  style={{
                    backgroundColor: `${landingTheme.colors.navy}14`,
                    color: landingTheme.colors.navy,
                  }}
                >
                  {post.category}
                </Badge>
                <time className="text-sm text-muted-foreground">
                  {formatDate(post.published_at)}
                </time>
              </div>
              <h1 className="font-heading text-4xl font-semibold leading-[1.08] tracking-tight text-foreground md:text-5xl lg:text-[3.25rem]">
                {post.title}
              </h1>
              {post.author_name && (
                <p className="mt-6 text-sm text-muted-foreground">
                  By <span className="font-semibold text-foreground">{post.author_name}</span>
                </p>
              )}
            </header>

            <div
              className="blog-prose space-y-6 font-serif text-[1.05rem] leading-[1.85] text-zinc-800 sm:text-[1.125rem]"
              dangerouslySetInnerHTML={{ __html: toc.html || post.content }}
            />

            {faqs.length > 0 ? (
              <section
                className="mt-16 border-t border-border pt-12"
                aria-labelledby="blog-faq-heading"
              >
                <h2
                  id="blog-faq-heading"
                  className="mb-6 font-heading text-2xl font-semibold tracking-tight text-foreground md:text-3xl"
                >
                  Frequently asked questions
                </h2>
                <dl className="space-y-4">
                  {faqs.map((f, i) => (
                    <Card
                      key={`${i}-${f.question.slice(0, 24)}`}
                      className="border-border/80 shadow-xs"
                    >
                      <CardContent className="px-4 py-4">
                        <dt className="text-base font-semibold text-foreground">{f.question}</dt>
                        <dd className="mt-2 text-[1.05rem] leading-relaxed text-muted-foreground">
                          {f.answer}
                        </dd>
                      </CardContent>
                    </Card>
                  ))}
                </dl>
              </section>
            ) : null}
          </div>

          <BlogArticleAside
            tocAllItems={tocAllItems}
            activeTocId={activeTocId}
            scrollToId={scrollToId}
            relatedPosts={relatedPosts}
            onSelectPost={onSelectPost}
          />
        </div>
      </div>
    </article>
  );
};

export default BlogArticlePage;
