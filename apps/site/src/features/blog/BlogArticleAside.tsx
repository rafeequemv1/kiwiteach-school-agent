import { Card, CardContent } from '@/components/ui/card';
import { pathForMarketingTab } from '../landing/marketingRoutes';
import type { BlogPost } from './types';

/** Sidebar: table of contents and related articles. */
export function BlogArticleAside({
  tocAllItems,
  activeTocId,
  scrollToId,
  relatedPosts,
  onSelectPost,
}: {
  tocAllItems: { id: string; text: string; level: 2 | 3 }[];
  activeTocId: string | null;
  scrollToId: (id: string) => void;
  relatedPosts: BlogPost[];
  onSelectPost?: (slug: string) => void;
}) {
  return (
    <aside className="w-full shrink-0 lg:sticky lg:top-24 lg:w-[min(100%,16.5rem)]">
      <div className="rounded-xl border border-border/80 bg-white p-4 shadow-xs sm:p-5">
        <p className="text-[13px] font-bold uppercase tracking-wide text-black">
          Table of contents
        </p>
        <nav
          className="mt-3 max-h-[min(50vh,22rem)] space-y-0.5 overflow-y-auto pr-1 lg:max-h-[min(42vh,22rem)]"
          aria-label="Article sections"
        >
          {tocAllItems.length === 0 ? (
            <p className="text-sm text-zinc-600">No sections detected.</p>
          ) : (
            tocAllItems.map((item) => {
              const active = activeTocId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollToId(item.id)}
                  className={`block w-full border-l-2 py-1.5 text-left text-[15px] font-semibold leading-snug transition-colors ${
                    item.level === 3 ? 'pl-4' : 'pl-2.5'
                  } ${
                    active
                      ? 'border-black text-black'
                      : 'border-transparent text-black/80 hover:border-zinc-300 hover:text-black'
                  }`}
                >
                  {item.text}
                </button>
              );
            })
          )}
        </nav>
      </div>
      <div className="mt-6">
        <p className="text-[13px] font-bold uppercase tracking-wide text-black">Read next</p>
        <div className="mt-3 space-y-3">
          {relatedPosts.length === 0 ? (
            <p className="text-xs text-muted-foreground">No related articles found.</p>
          ) : (
            relatedPosts.map((p) => (
              <a
                key={p.id}
                href={pathForMarketingTab('blog-post', p.slug)}
                className="block no-underline"
                onClick={(e) => {
                  e.preventDefault();
                  onSelectPost?.(p.slug);
                }}
              >
                <Card className="cursor-pointer border-border/80 transition-colors hover:bg-muted/50">
                  <CardContent className="p-3">
                    <div className="flex items-start gap-3">
                      <div className="h-[54px] w-[54px] shrink-0 overflow-hidden rounded-lg border border-border bg-muted">
                        {p.cover_image_url ? (
                          <img
                            src={p.cover_image_url}
                            alt=""
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        ) : null}
                      </div>
                      <div className="min-w-0 text-left">
                        <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                          {p.category}
                        </p>
                        <p className="mt-1 line-clamp-2 text-sm font-semibold text-foreground">
                          {p.title}
                        </p>
                        {p.excerpt ? (
                          <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                            {p.excerpt}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </a>
            ))
          )}
        </div>
      </div>
    </aside>
  );
}
