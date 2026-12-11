# Working on KiwiTeach

Rules for anyone changing this code, human or AI. They are short because each
one is enforced by a test, a lint script or CI. Read
[docs/decisions](docs/decisions) for the reasons; 0003 is the current design.

## Layout

| Path                 | What it is                                                                                                                                                                                                       |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/api`           | Cloudflare Worker: Hono API under `/api/*`, sign-in, and it serves the web app                                                                                                                                   |
| `apps/web`           | React app at `/app` (Vite, Tailwind). Talks only to `/api` on its own origin. The old dashboard's sections live at `/app/<section>` (`features/shell/sections.ts`); one not rebuilt yet shows a coming-soon page |
| `apps/site`          | Public site at `/`, from the old app; same lint and size rules (decision 0004)                                                                                                                                   |
| `packages/shared`    | The API contract (zod schemas, routes), roles and permissions, `callApi`                                                                                                                                         |
| `packages/db`        | D1 migrations, table types, the tenant guard, `createDb`                                                                                                                                                         |
| `packages/questions` | Renders question text (the old app's LaTeX shorthand, KaTeX), figures and matching columns; used by the site and the app                                                                                         |

## Commands

```bash
pnpm install
pnpm db:migrate:local       # apply migrations to the local D1 database
pnpm lint && pnpm typecheck && pnpm test
pnpm build                  # site + app into dist/, served by the Worker
pnpm dev:api                # Worker on :8787 (copy apps/api/.dev.vars.example first)
pnpm dev:web                # web app on :5173, proxying /api to :8787
pnpm --filter @kiwiteach/api spike   # 10,000-request isolation test
```

## Rules

1. **Database access goes through `asUser()` or `inSchool()`** (`apps/api/src/lib/tenant.ts`).
   They hand you a database limited by the tenant guard to the signed-in user
   and, after the membership and permission check, one school. Nothing else
   may call `createDb` or touch `env.DB` (`scripts/check-boundaries.mjs`).
   Work outside any school (question review) uses `asPlatform()`, which
   checks the user's platform roles (decision 0006).
2. **Every query on a school-owned table filters by `school_id = <this school>`**
   (or, for reads, the user's own rows). The guard refuses anything else at
   runtime, so a missing filter fails your tests, not production.
3. **New tables:** add them to `packages/db/src/schema.ts` (types and
   `TABLE_COLUMNS`) and to the guard's `RULES` in `guard-rules.ts`. A table the
   guard does not know cannot be queried. Use `STRICT`, checks that match
   the contract, and foreign keys.
4. **Migrations are append-only.** Never edit one that has been applied;
   add the next number.
5. **No raw SQL that names a table.** `sql` fragments for expressions are
   fine; queries go through the builder so the guard can see them.
6. **Sign-in tables (`sessions`, `email_codes`, `user_identities`) are only
   touched under `apps/api/src/auth/`.**
7. **Every school-scoped route gets a cross-school test**: a member of another
   school must get 404, and a role without the permission 403.
8. **Declare a route in `packages/shared/src/contract.ts` first.** Validate input
   with `validate()`, and send output through `route.response.parse()` so only
   contract fields leave the server.
9. **Errors are `ApiError(status, code, message)`** with a stable `code`. Add an
   `error.<code>` string in `apps/web/src/i18n/en.ts` when users can see it.
   UI text goes through `t()`.
10. **Logs are JSON via `log()`.** Never log tokens, codes, emails, names or row data.
11. **Files stay under 400 lines.** Split by responsibility. In `apps/site`, split by
    moving code, so that no page renders differently.
12. **Dependencies are pinned exactly and must be 14+ days old**
    (`minimumReleaseAge` in `pnpm-workspace.yaml`). Prefer the platform and
    what is already installed over a new package.

## Security model in one paragraph

The browser holds an HttpOnly session cookie and nothing else; D1 stores only
its hash. People sign in with a 6-digit email code or Google. State-changing
requests must come from our own origin, sign-in is rate-limited per IP and
everything else per user. Every query passes the tenant guard, which refuses
any query on school data that is not pinned to the checked school (or to the
user's own rows), so one bug in a route cannot read another school's data.
