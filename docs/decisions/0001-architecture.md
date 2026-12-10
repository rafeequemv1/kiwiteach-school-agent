# 0001: One Worker, Supabase Postgres behind Hyperdrive, row-level security per request

Status: superseded by [0003](0003-all-cloudflare.md) (December 2026). Kept for the history:
the Worker, Hono, contracts, rate limits and tests carried over; Supabase, Hyperdrive and
row-level security did not.

## Context

KiwiTeach is being rebuilt on Cloudflare. The old app let the browser query
Supabase directly (PostgREST), which spread security rules across the client,
policies and edge functions, and made cost and load hard to control. Schools
need their data kept apart, the app must stay fast on Indian school networks,
and a school of 5,000 students must be able to sit an exam at the same time.

## Decision

- **One Worker** (`apps/api`) serves the web app's static files through Workers
  Assets and the API under `/api/*`. Static requests never run the Worker
  (`run_worker_first: ["/api/*"]`), so they cost nothing and stay fast.
- **Hono** for routing: small, typed, made for Workers.
- **Supabase Postgres in Mumbai (ap-south-1)**, reached through **Hyperdrive**,
  which pools connections close to the database. Hyperdrive's query cache is
  off for this connection, because every query runs as a signed-in user and a
  cached result could be served to the wrong person. A second, cached
  connection can be added later for public, user-independent reads.
- **Smart Placement** runs the Worker near the database when that is faster.
- **Supabase Auth only.** The browser signs in with Supabase and sends the
  access token to our API. The Worker verifies it with `jose` against the
  project's JWKS (ES256/RS256; the legacy shared secret is never accepted).
  The Data API is disabled and all tables live in the private `app` schema.
- **Row-level security on every request.** The Worker connects as `kt_worker`
  (no BYPASSRLS). `withTenant()` opens a transaction whose first statement,
  `app.set_context(user, school, request id)`, sets transaction-local settings
  and returns the user's role in one round trip. Policies check those settings
  against real memberships, so a bug in a route cannot leak another school's rows.
- **Per-user rate limits** with the Workers rate-limiting binding, failing
  closed. Keyed by user, not IP, because a whole school often shares one IP.
- **Kysely** for typed SQL, with types generated from the database
  (`pnpm db:codegen`); CI fails if they drift from the migrations.
- **Tests run on the real thing**: database tests against Postgres, API tests
  inside workerd with Miniflare's Hyperdrive emulation, including a test of
  2,000 interleaved pooled transactions that must show zero foreign rows.

## Consequences

- One deployable, one domain, no CORS. Preview URLs are off because they would
  share production bindings.
- Every query pays for one extra statement (`set_context`), traded for
  database-enforced isolation. It also returns the role, so permission checks
  cost no extra round trip.
- Postgres keeps us on ltree, pgvector and RLS, which D1 does not offer, at
  the cost of a database outside Cloudflare.

## Alternatives considered

- **Browser to Supabase Data API (the old design):** rejected; it puts the
  security boundary in policies the whole internet can probe.
- **Cloudflare D1:** rejected for now; no RLS, no pgvector, and the question
  bank wants Postgres features.
- **A Durable Object per school:** strong isolation, but cross-school reporting
  and the shared question bank get hard. Durable Objects are planned for live
  exam attempts instead.
