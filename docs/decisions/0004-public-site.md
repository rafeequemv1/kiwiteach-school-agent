# 0004: The public site moves over as-is, at `/`; the app moves to `/app`

Status: accepted (December 2026).

## Context

kiwiteach.com has a public site that brings in most visitors: the landing
page, free teacher tools, the blog, pricing, NEET past papers and mock tests,
and the trust pages (66 HTML pages, each pre-rendered for search engines).
The owner asked for it to come over exactly as it is. It was built on
Supabase, which this build no longer uses (decision 0003).

## Decision

**Copy, do not rewrite.** `apps/site` started as the old site's source files,
as they were. Rewriting its 108 files would change how pages look and rank,
for no gain to visitors. The boundary check forbids it from importing
database code or Supabase.

_Update:_ the site now uses this repo's React, Tailwind 4 and Vite versions,
and it follows the same rules as the rest of the code: Biome lints it (only
`dist/` and `public/` are skipped) and every file is under 400 lines. Long
files were split by moving code, not by changing it, and the built pages
were compared screenshot by screenshot with the originals.

**Only the data calls changed.** Everything that called Supabase now does
one of two things:

- _Built in:_ blog posts and pricing plans change rarely, so
  `scripts/supabase-export/site-data.mjs` wrote them to `src/data/*.json`.
- _From the Worker:_ past papers and mock tests come from D1 through
  `apps/api/src/routes/content.ts`. Lists and previews are public
  (`/api/public/*`, cached five minutes, rate-limited per IP); full papers
  and scoring need sign-in (`/api/content/*`). Answer keys never leave the
  server: a mock test is scored in the Worker, as the old database function
  did, and the report is kept for the student.

The content tables are reachable read-only, through a `public` rule in the
tenant guard: reads need no pin, every write is refused.

**One Worker, one origin.** `pnpm build` builds the site and the app and
`scripts/assemble-assets.mjs` puts them in one `dist/` (site at the root, app
under `/app`), with a `_headers` file: the old site's security headers for the
site, and the app's stricter ones for `/app/*`. The Worker runs first only for
`/api/*`, `/app/*`, `/files/*` and the old `/dashboard/*` addresses (redirected
to the same section under `/app`); everything else is a static file. Sign-in
returns people to `/app`. The old `/login` and `/signup` addresses forward
there.

**Files.** Images in questions and papers were Supabase storage links. They
are now in R2 and served by the Worker at `/files/<bucket>/<path>`, for the
public buckets only; the loader rewrote the links in D1 to match.

## Consequences

- The site keeps its look, its addresses and its pre-rendered SEO pages.
- Changes to it should be small and must not change how its pages look
  unless that is the point of the change; a page that needs real work is
  rebuilt in `apps/web`.
- Online exams, the question bank and the AI agent live in the app; their
  links from the site lead there.
