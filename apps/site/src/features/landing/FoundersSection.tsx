import { FOUNDERS } from '@kiwiteach/shared/founders';

const initials = (name: string) =>
  name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2);

/** The two founders, with their IISER and public profiles (About, Team and test-prep pages). */
export function FoundersSection({ heading = 'Founded by IISER alumni' }: { heading?: string }) {
  return (
    <section aria-label={heading || 'Founders'}>
      {heading ? (
        <h2 className="font-heading text-xl font-semibold text-foreground">{heading}</h2>
      ) : null}
      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        {FOUNDERS.map((f) => (
          <article
            key={f.id}
            id={f.id}
            className="rounded-2xl border border-border bg-white p-6 shadow-xs"
          >
            <div className="flex items-center gap-4">
              <div
                aria-hidden
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-zinc-900 font-heading text-lg font-semibold text-white"
              >
                {initials(f.name)}
              </div>
              <div>
                <h3 className="font-heading text-lg font-semibold text-foreground">{f.name}</h3>
                <p className="text-sm font-medium text-indigo-600">{f.role}</p>
                <p className="text-xs text-muted-foreground">
                  Alumnus,{' '}
                  <a
                    href={f.alumniUrl}
                    rel="nofollow noopener"
                    target="_blank"
                    className="font-semibold text-foreground underline-offset-4 hover:underline"
                  >
                    {f.alumniOf}
                  </a>
                </p>
              </div>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{f.bio}</p>
            {f.sameAs.length ? (
              <ul className="mt-4 flex flex-wrap gap-2">
                {f.sameAs.map((s) => (
                  <li key={s.url}>
                    <a
                      href={s.url}
                      rel="me noopener"
                      target="_blank"
                      className="inline-block rounded-full border border-border px-3 py-1 text-xs font-semibold text-foreground hover:border-indigo-400 hover:text-indigo-700"
                    >
                      {s.label}
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}
          </article>
        ))}
      </div>
    </section>
  );
}
