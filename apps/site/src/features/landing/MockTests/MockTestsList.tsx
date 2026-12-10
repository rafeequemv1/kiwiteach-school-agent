import { ArrowLeft, Clock, Loader2, Lock } from 'lucide-react';
import type React from 'react';
import { useEffect, useState } from 'react';
import {
  type B2cMockDatabase,
  type B2cMockTest,
  getB2cMockDatabaseBySlug,
  listB2cMockTests,
} from '../../../services/b2cMockTests';
import { pathForMockTests } from '../marketingRoutes';

type Props = {
  dbSlug: string;
  onBack: () => void;
  /** Prefer SEO slug; falls back to id. */
  onSelectTest: (testSlugOrId: string) => void;
};

export const MockTestsList: React.FC<Props> = ({ dbSlug, onBack, onSelectTest }) => {
  const [db, setDb] = useState<B2cMockDatabase | null>(null);
  const [tests, setTests] = useState<B2cMockTest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const database = await getB2cMockDatabaseBySlug(dbSlug);
        if (!database) {
          if (!cancelled) setError('Database not found');
          return;
        }
        const rows = await listB2cMockTests(database.id);
        if (!cancelled) {
          setDb(database);
          setTests(rows);
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load tests');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [dbSlug]);

  return (
    <section className="border-b border-border bg-background px-4 pb-24 pt-28 md:px-6 md:pt-24">
      <div className="mx-auto max-w-5xl">
        <button
          type="button"
          onClick={onBack}
          className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          All databases
        </button>

        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">Mock test</p>
        <h1 className="mt-3 font-heading text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
          {db?.name ?? dbSlug.toUpperCase()} mocks
        </h1>
        <p className="mt-3 max-w-2xl text-base text-muted-foreground">
          {db?.description || 'Pick a mock test to begin.'}
        </p>

        {loading ? (
          <div className="mt-12 flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            Loading tests…
          </div>
        ) : null}

        {error ? (
          <p className="mt-8 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </p>
        ) : null}

        {!loading && !error ? (
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {tests.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-12 text-center sm:col-span-2">
                <p className="font-heading text-lg font-semibold text-foreground">Coming soon</p>
                <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
                  {dbSlug === 'neet'
                    ? 'NEET mock papers are on the way. Check back soon — IISER mocks are available now.'
                    : 'Published mocks for this database will appear here shortly.'}
                </p>
                <button
                  type="button"
                  disabled
                  className="mt-5 inline-flex cursor-not-allowed items-center justify-center rounded-full border border-border bg-zinc-100 px-4 py-2 text-sm font-semibold text-zinc-500"
                >
                  Coming soon
                </button>
              </div>
            ) : (
              tests.map((test) => {
                const paid = test.access_tier === 'paid';
                return (
                  <div
                    key={test.id}
                    className="flex flex-col rounded-2xl border border-border bg-card p-5 shadow-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-heading text-lg font-semibold text-foreground">
                          {test.title}
                        </h2>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            paid ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-900'
                          }`}
                        >
                          {paid ? 'Paid' : 'Free'}
                        </span>
                      </div>
                      {test.description ? (
                        <p className="mt-1.5 text-sm text-muted-foreground">{test.description}</p>
                      ) : null}
                      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" aria-hidden />
                          {test.duration_minutes} min
                        </span>
                        <span>{test.question_count} questions</span>
                        <span>
                          Marks +{test.marks_correct} / {test.marks_wrong} /{' '}
                          {test.marks_unattempted}
                        </span>
                      </div>
                    </div>
                    <div className="mt-5">
                      {paid || test.question_count === 0 ? (
                        <button
                          type="button"
                          disabled
                          className="inline-flex h-10 cursor-not-allowed items-center gap-1.5 rounded-full border border-border bg-muted px-4 text-sm font-medium text-muted-foreground"
                          title="Coming soon"
                        >
                          <Lock className="h-3.5 w-3.5" aria-hidden />
                          Coming soon
                        </button>
                      ) : (
                        <a
                          href={pathForMockTests(dbSlug, test.slug || test.id)}
                          onClick={(e) => {
                            e.preventDefault();
                            onSelectTest(test.slug || test.id);
                          }}
                          className="inline-flex h-10 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground no-underline transition hover:opacity-90"
                        >
                          Start free mock
                        </a>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : null}
      </div>
    </section>
  );
};

export default MockTestsList;
