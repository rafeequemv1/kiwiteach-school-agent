# 0003: Everything on Cloudflare: D1, a tenant guard, our own sign-in

Status: accepted (December 2026). Replaces [0001](0001-architecture.md).

## Context

The owner decided the rebuild runs on Cloudflare alone, with no Supabase.
That removes Postgres row-level security and Supabase Auth, the two things
0001 leaned on for school isolation and sign-in.

## Decision

**Data: one D1 database** (SQLite, created near India with the `apac` hint).
Every table is `STRICT`; checks mirror the zod contract; D1 enforces foreign
keys. Writes are serialised, which makes some rules simple and race-proof:
a trigger caps each person at 10 schools, and AI spend is reserved with one
conditional `UPDATE`.

**Isolation: a tenant guard instead of row-level security.** The API reaches
the database only through `createDb(d1, scope)`, a Kysely instance with a
plugin that inspects every query before it is compiled
(`packages/db/src/guard.ts`). A query is refused unless each school-owned
table it touches is pinned, in its `WHERE` or its own `JOIN ... ON`, to the
request's school, or (reads only) to the signed-in user or a row pinned that
way. Writes must be pinned to the school, key columns cannot change, raw SQL
statements and unknown tables are refused, and the sign-in tables are not
reachable at all. `scope.schoolId` is set only after the user's active
membership and permission were checked (`inSchool()`).

The guard is stricter than it needs to be: it proves safety from the query's
shape, so an unusual but safe query is refused and has to be rewritten.
That is the trade we want. Tests check both sides: allowed patterns work,
and fourteen kinds of unsafe query are refused before anything reaches D1. Lint
blocks the ways around it (raw D1, `createDb` outside `lib/tenant.ts`, raw
SQL that names a table).

**Sign-in: our own, with two methods.**

- _Email code:_ 6 digits, stored only as an HMAC; 10 minutes, 5 guesses,
  one new code per 30 seconds and 10 per day per address. Sent with the
  Cloudflare Email Service binding from `login@kiwiteach.com`.
- _Google:_ OpenID Connect code flow with PKCE, state and nonce, carried in
  a signed, 10-minute `__Host-` cookie. The ID token is verified against
  Google's keys; only verified emails are accepted, and an existing account
  with the same email is linked.
- _Sessions:_ a random 256-bit token in a `__Host-` cookie (HttpOnly,
  Secure, SameSite=Lax); D1 keeps only its SHA-256. 30 days, extended at
  most once a day. A daily cron deletes ended sessions and old codes.
- State-changing requests must come from our own origin. Sign-in routes are
  rate-limited per IP, everything else per user.

## Consequences

- One vendor, one bill, no database outside Cloudflare, and no connection
  pooling to manage. Locally the same spike ran at 436 requests a second
  against 181 with Postgres, at a lower median latency.
- Isolation now depends on our code (the guard and its tests) rather than
  the database. The guard is small and tested by mutation, but it is ours to
  maintain.
- D1 limits to plan around: 10 GB per database and one writer at a time.
  Live exams (thousands of answers a minute) will use a Durable Object per
  exam and write results to D1 in batches; school files go to R2; question
  search will use Vectorize.
- Email sending is in public beta. If it is unavailable, Google sign-in
  still works, and the code route answers 503 rather than failing silently.
