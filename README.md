# KiwiTeach

AI tools and content for Indian schools and teachers. This is the rebuild:
one Cloudflare Worker in front of Supabase Postgres, with row-level security
on every request. Read [AGENTS.md](AGENTS.md) before changing code and
[docs/decisions](docs/decisions) for why it is built this way.

## Run it locally

You need Node 22, pnpm 10 (`corepack enable`) and Docker.

```bash
pnpm install
docker compose up -d     # Postgres 17 on 127.0.0.1:54329
pnpm db:dev              # creates and migrates kiwiteach_dev
pnpm lint && pnpm typecheck && pnpm test
```

To click around, copy `apps/api/.dev.vars.example` to `apps/api/.dev.vars`
and `apps/web/.env.example` to `apps/web/.env.local`, fill in a development
Supabase project, then run `pnpm dev:api` and `pnpm dev:web` in two terminals
and open http://localhost:5173.

## Set up Supabase (once per environment)

1. Create a project in **Mumbai (ap-south-1)**.
2. **Settings → API → Data API: turn it off.** The app never uses PostgREST.
3. **Settings → JWT keys:** switch to asymmetric signing keys (ECC P-256).
   The Worker only accepts ES256 or RS256 tokens checked against the JWKS.
4. **Authentication → Email templates → Magic link:** add `{{ .Token }}` so
   users can type the code if the link opens in a different browser.
5. **Authentication → URL configuration:** set the site URL to the app's
   domain and add `http://localhost:5173` for development.
6. Run the migrations with the `postgres` connection string:

   ```bash
   DATABASE_ADMIN_URL='postgresql://postgres:...@db.<ref>.supabase.co:5432/postgres' \
   KT_WORKER_PASSWORD='<long random password>' pnpm db:migrate
   ```

   This creates the `app` schema and the `kt_worker` role and sets its
   password. Keep the password in a password manager only.

## Set up Cloudflare (once per environment)

```bash
cd apps/api
npx wrangler login
npx wrangler hyperdrive create kiwiteach-db --caching-disabled \
  --connection-string='postgresql://kt_worker:<password>@db.<ref>.supabase.co:5432/postgres'
```

If Hyperdrive cannot reach the direct host (it is IPv6 only on some plans),
use the **session pooler** connection string from Supabase instead, with
the same user and password.

Put the printed Hyperdrive id in `wrangler.jsonc`, set `SUPABASE_URL` there
to the project URL, then:

```bash
pnpm build && pnpm --filter @kiwiteach/api exec wrangler deploy
```

## Layout

| Path              | What it is                                           |
| ----------------- | ---------------------------------------------------- |
| `apps/api`        | Worker: API under `/api/*`, serves the web app       |
| `apps/web`        | React app                                            |
| `packages/shared` | API contract, roles, typed client                    |
| `packages/db`     | Migrations, Kysely types, tenant-scoped transactions |
