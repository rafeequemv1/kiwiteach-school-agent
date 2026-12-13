import { ArrowLeft, Clock, PenLine } from 'lucide-react';
import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { pathForMarketingTab } from '../landing/marketingRoutes';
import { landingTheme } from '../landing/theme';
import { fetchPublishedPosts } from './blogApi';
import type { BlogPost } from './types';

interface BlogIndexPageProps {
  onBack: () => void;
  onSelectPost: (slug: string) => void;
}

const BlogIndexPage: React.FC<BlogIndexPageProps> = ({ onBack, onSelectPost }) => {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const list = await fetchPublishedPosts();
      if (!cancelled) {
        setPosts(list);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const formatDate = (iso?: string | null) => {
    if (!iso) return '';
    try {
      return new Date(iso).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return '';
    }
  };

  const categories = useMemo(() => {
    const set = new Set<string>();
    posts.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return ['All', ...Array.from(set)];
  }, [posts]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    posts.forEach((p) => {
      if (!p.category) return;
      counts[p.category] = (counts[p.category] || 0) + 1;
    });
    counts.All = posts.length;
    return counts;
  }, [posts]);

  const filteredPosts = useMemo(() => {
    if (selectedCategory === 'All') return posts;
    return posts.filter((p) => p.category === selectedCategory);
  }, [posts, selectedCategory]);

  return (
    <div className="min-h-screen bg-muted/30 px-4 pb-16 pt-20 sm:px-6 sm:pt-24">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 md:flex-row md:items-start md:gap-6">
        <div className="min-w-0 flex-1">
          <div className="mb-8 flex flex-col gap-4 border-b border-border/60 pb-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h1 className="font-heading text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
                Journal
              </h1>
              <p className="mt-2 max-w-xl text-base leading-relaxed text-muted-foreground">
                Long-form notes on assessment design, classroom rhythm, and thoughtful use of
                technology.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="h-9 w-fit shrink-0 gap-2 self-start sm:self-center"
              onClick={onBack}
            >
              <ArrowLeft className="size-4" aria-hidden />
              Back
            </Button>
          </div>

          {loading ? (
            <div className="flex justify-center py-16">
              <div
                className="size-9 animate-spin rounded-full border-2 border-muted border-t-primary"
                aria-hidden
              />
            </div>
          ) : posts.length === 0 ? (
            <BlogEmptyState />
          ) : (
            <ul className="grid list-none grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
              {filteredPosts.map((post) => (
                <li key={post.id}>
                  <a
                    href={pathForMarketingTab('blog-post', post.slug)}
                    onClick={(e) => {
                      e.preventDefault();
                      onSelectPost(post.slug);
                    }}
                    className="group block h-full no-underline"
                  >
                    <Card className="h-full overflow-hidden border-border/80 bg-white shadow-xs transition-shadow hover:shadow-md">
                      <div className="relative aspect-16/10 w-full overflow-hidden bg-muted">
                        {post.cover_image_url ? (
                          <img
                            src={post.cover_image_url}
                            alt=""
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div
                            className="h-full w-full"
                            style={{ background: landingTheme.gradients.darkPanel }}
                          />
                        )}
                        <Badge
                          variant="secondary"
                          className="absolute left-2 top-2 px-1.5 py-0 text-[9px] font-semibold uppercase tracking-wider text-white"
                          style={{ backgroundColor: landingTheme.colors.navy }}
                        >
                          {post.category}
                        </Badge>
                      </div>
                      <CardContent className="flex flex-col p-2.5 sm:p-3">
                        <span className="flex items-center gap-1 text-[10px] font-medium text-muted-foreground">
                          <Clock className="size-3" aria-hidden />
                          {formatDate(post.published_at)}
                        </span>
                        <h2 className="mt-1 line-clamp-2 font-serif text-sm font-semibold leading-snug text-black transition-colors group-hover:text-primary sm:text-[0.95rem]">
                          {post.title}
                        </h2>
                        {post.excerpt ? (
                          <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-zinc-600">
                            {post.excerpt}
                          </p>
                        ) : null}
                        <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-border/70 pt-2">
                          <p className="truncate text-[11px] font-semibold text-black">
                            {post.author_name || 'KiwiTeach'}
                          </p>
                          <span className="shrink-0 text-[11px] font-semibold text-primary">
                            Read more →
                          </span>
                        </div>
                      </CardContent>
                    </Card>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>

        {loading || posts.length === 0 ? null : (
          <aside className="md:w-52 md:shrink-0">
            <div className="md:sticky md:top-24">
              <Card className="border-border/80 shadow-xs">
                <CardContent className="p-4 sm:p-5">
                  <p className="text-[13px] font-bold uppercase tracking-wide text-black">
                    Table of contents
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5 md:flex-col md:gap-1">
                    {categories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedCategory(cat)}
                        className={`flex min-h-10 w-full items-center justify-between gap-2 rounded-md border px-3 py-2 text-left text-[15px] font-semibold transition-colors md:rounded-lg ${
                          selectedCategory === cat
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border bg-card text-black hover:bg-muted'
                        }`}
                      >
                        <span className="truncate">{cat}</span>
                        <span
                          className={`shrink-0 rounded-full px-1.5 py-0.5 text-xs font-semibold tabular-nums ${
                            selectedCategory === cat
                              ? 'bg-primary-foreground/15 text-primary-foreground'
                              : 'bg-muted text-black/70'
                          }`}
                        >
                          {categoryCounts[cat] ?? 0}
                        </span>
                      </button>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};

/** Shown while the journal has no published posts. */
function BlogEmptyState() {
  return (
    <div
      className="flex flex-col items-center rounded-2xl border border-dashed border-border bg-white px-6 py-16 text-center"
      data-testid="blog-empty"
    >
      <div className="mb-4 flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <PenLine className="size-5" aria-hidden />
      </div>
      <h2 className="font-heading text-xl font-semibold text-foreground">
        New articles are on the way
      </h2>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
        We are writing fresh guides on assessment, classroom practice and exam preparation. Check
        back soon.
      </p>
      <a
        href={pathForMarketingTab('neet')}
        className="mt-6 text-sm font-semibold text-primary underline-offset-4 hover:underline"
      >
        Practise NEET previous year questions meanwhile
      </a>
    </div>
  );
}

export default BlogIndexPage;
