# Working on KiwiTeach

Rules for anyone changing this code, human or AI. They are short because each
one is enforced by a test, a lint script or CI. Read
[docs/decisions](docs/decisions) for the reasons.

## Layout

| Path              | What it is                                                                    |
| ----------------- | ----------------------------------------------------------------------------- |
| `apps/api`        | Cloudflare Worker: Hono API under `/api/*`, and it serves the web app's files |
| `apps/web`        | React app (Vite, Tailwind). Talks only to `/api` and to Supabase Auth         |
| `packages/shared` | The API contract (zod schemas, routes), roles and permissions, `callApi`      |
| `packages/db`     | SQL migrations, Kysely types, `withTenant`, migration runner                  |

## Commands

```bash
docker compose up -d        # local Postgres on 127.0.0.1:54329
pnpm db:dev                 # create, migrate and open kiwiteach_dev
pnpm lint && pnpm typecheck && pnpm test
pnpm dev:api                # Worker on :8787 (copy apps/api/.dev.vars.example first)
pnpm dev:web                # web app on :5173, proxying /api to :8787
```

## Rules

1. **Database access goes through `asUser()` or `inSchool()`** (`apps/api/src/lib/tenant.ts`).
   They open a transaction that calls `app.set_context()`, so row-level
   security knows the user and school. Nothing else may open the database
   (`scripts/check-boundaries.mjs` fails the build).
2. **New tables live in schema `app`, with RLS on and explicit grants.** Write
   policies with `(select app.current_school_id())`, not a bare call, so
   Postgres evaluates it once per query. Tests fail if any table lacks RLS or
   any function is executable by PUBLIC.
3. **Migrations are append-only.** Never edit one that has been applied; add the
   next number. The runner refuses a changed checksum.
4. **Every school-scoped route gets a cross-school test**: a member of another
   school must get 404, and a role without the permission 403.
5. **Declare a route in `packages/shared/src/contract.ts` first.** Validate input
   with `validate()`, and send output through `route.response.parse()` so only
   contract fields leave the server.
6. **Errors are `ApiError(status, code, message)`** with a stable `code`. Add an
   `error.<code>` string in `apps/web/src/i18n/en.ts` when users can see it.
7. **UI text goes through `t()`.** No hard-coded strings in components.
8. **Logs are JSON via `log()`.** Never log tokens, emails, names or row data.
9. **Files stay under 400 lines.** Split by responsibility.
10. **Dependencies are pinned exactly and must be 14+ days old**
    (`minimumReleaseAge` in `pnpm-workspace.yaml`). Prefer the platform and
    what is already installed over a new package.

## Security model in one paragraph

The browser holds a Supabase access token and nothing else. The Worker checks
the token against Supabase's public keys (JWKS, asymmetric only), rate-limits
per user, and runs every query as `kt_worker`, a role with no special powers,
inside a transaction scoped to that user and school. Row-level security
decides what each query can see. Sensitive writes (creating a school,
reserving AI budget) go through `SECURITY DEFINER` functions that check the
caller themselves. The Supabase Data API is off, so the database has no
public HTTP surface.
