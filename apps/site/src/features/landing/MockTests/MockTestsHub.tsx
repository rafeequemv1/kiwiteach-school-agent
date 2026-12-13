import { ArrowRight, BookOpen, FlaskConical, Loader2, Lock } from 'lucide-react';
import type React from 'react';
import { useEffect, useState } from 'react';
import {
  type B2cMockDatabase,
  listB2cMockDatabases,
  listB2cMockTests,
} from '../../../services/b2cMockTests';
import { pathForMockTests } from '../marketingRoutes';
import { isListedMockTest, isPublicMockDatabase, PUBLIC_MOCK_TESTS } from './publicMockTests';

type Props = {
  onSelectDatabase: (slug: string) => void;
};

const iconForSlug = (slug: string) => {
  if (slug === 'iiser') return FlaskConical;
  return BookOpen;
};

export const MockTestsHub: React.FC<Props> = ({ onSelectDatabase }) => {
  const [rows, setRows] = useState<Array<B2cMockDatabase & { testCount: number }>>([]);
  // Nothing to load while no mock test is listed for the public site.
  const [loading, setLoading] = useState(PUBLIC_MOCK_TESTS.length > 0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (PUBLIC_MOCK_TESTS.length === 0) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const data = (await listB2cMockDatabases()).filter((db) => isPublicMockDatabase(db.slug));
        const withCounts = await Promise.all(
          data.map(async (db) => ({
            ...db,
            testCount: (await listB2cMockTests(db.id)).filter((t) => isListedMockTest(db.slug, t))
              .length,
          })),
        );
        if (!cancelled) setRows(withCounts);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load databases');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const empty = !loading && !error && rows.length === 0;

  return (
    <section className="border-b border-border bg-background px-4 pb-24 pt-28 md:px-6 md:pt-24">
      <div className="mx-auto max-w-5xl">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">Mock test</p>
        <h1 className="mt-3 font-heading text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
          {empty ? 'Free online mock tests' : 'Choose your exam database'}
        </h1>
        {empty ? null : (
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted-foreground md:text-lg">
            Free mocks are open after a short preview. Sign up to unlock the full paper. Paid mocks
            will appear here next.
          </p>
        )}

        {loading ? (
          <div className="mt-12 flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            Loading databases…
          </div>
        ) : null}

        {error ? (
          <p className="mt-8 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </p>
        ) : null}

        {empty ? <MockTestsEmptyState /> : null}

        {!loading && !error && rows.length > 0 ? (
          <div className="mt-10 grid gap-5 sm:grid-cols-2">
            {rows.map((db) => {
              const Icon = iconForSlug(db.slug);
              const comingSoon = db.testCount === 0;
              if (comingSoon) {
                return (
                  <div
                    key={db.id}
                    className="rounded-2xl border border-border bg-card p-6 opacity-80 shadow-xs"
                  >
                    <div className="mb-4 flex items-start justify-between gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-zinc-100 text-black">
                        <Icon className="h-5 w-5" aria-hidden />
                      </div>
                      <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-black/70">
                        Coming soon
                      </span>
                    </div>
                    <h2 className="font-heading text-xl font-semibold text-black">{db.name}</h2>
                    <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                      Published mocks for {db.name} are not available yet. Check back soon.
                    </p>
                    <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-500">
                      <Lock className="h-4 w-4" aria-hidden />
                      Coming soon
                    </span>
                  </div>
                );
              }
              return (
                <a
                  key={db.id}
                  href={pathForMockTests(db.slug)}
                  onClick={(e) => {
                    e.preventDefault();
                    onSelectDatabase(db.slug);
                  }}
                  className="group block rounded-2xl border border-border bg-card p-6 shadow-xs no-underline transition hover:border-primary/40 hover:shadow-md"
                >
                  <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="h-5 w-5" aria-hidden />
                  </div>
                  <h2 className="font-heading text-xl font-semibold text-foreground">{db.name}</h2>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {db.description || `Mock tests for ${db.name}.`}
                  </p>
                  <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-primary">
                    View mocks
                    <ArrowRight
                      className="h-4 w-4 transition group-hover:translate-x-0.5"
                      aria-hidden
                    />
                  </span>
                </a>
              );
            })}
          </div>
        ) : null}
      </div>
    </section>
  );
};

/** Shown while no public mock test is listed (publicMockTests.json). */
function MockTestsEmptyState() {
  return (
    <div
      className="mt-10 rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center"
      data-testid="mock-tests-empty"
    >
      <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <BookOpen className="h-5 w-5" aria-hidden />
      </div>
      <h2 className="font-heading text-xl font-semibold text-foreground">
        New mock tests are on the way
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
        We are preparing fresh mock tests. Each one will be listed here as soon as it is published.
      </p>
      <a
        href="/neet-pyq"
        className="mt-5 inline-flex text-sm font-semibold text-primary underline-offset-4 hover:underline"
      >
        Practise NEET previous year questions meanwhile
      </a>
    </div>
  );
}

export default MockTestsHub;
