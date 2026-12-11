# KiwiTeach

AI tools and content for Indian schools and teachers, built entirely on
Cloudflare: one Worker serves the public site at `/`, the app at `/app` and
the API at `/api`; D1 holds the data, R2 holds the files, and sign-in (email
code or Google) is our own. Read [AGENTS.md](AGENTS.md) before
changing code and [docs/decisions/0003](docs/decisions/0003-all-cloudflare.md)
for why it is built this way.

## Run it locally

You need Node 22 and pnpm 10 (`corepack enable`). No Docker or database server.

```bash
pnpm install
pnpm db:migrate:local
pnpm lint && pnpm typecheck && pnpm test
```

To click around, copy `apps/api/.dev.vars.example` to `apps/api/.dev.vars`,
then run `pnpm dev:api` and `pnpm dev:web` in two terminals and open
http://localhost:5173/app/ (or `pnpm dev:site` for the public site on
http://localhost:5174). To see everything as production serves it, run
`pnpm build` and then `pnpm dev:api` alone: http://localhost:8787. Locally, sign-in emails are not delivered; use Google
(with a local OAuth client) or read the code from the `wrangler dev` output.

## Deploy

Every push to `main` that passes CI is deployed by
`.github/workflows/deploy.yml` (migrations first, then the Worker, site and
app). It needs one repository secret, `CLOUDFLARE_API_TOKEN`, with **Workers
Scripts: Edit**, **D1: Edit** and **Workers R2 Storage: Edit** on the account.

### First-time setup (once per environment)

1. Create the database near India and put its id in `apps/api/wrangler.jsonc`:

   ```bash
   cd apps/api
   npx wrangler d1 create kiwiteach --location apac
   pnpm db:migrate:remote
   ```

2. Set the secrets (each command prompts for the value):

   ```bash
   openssl rand -base64 48 | npx wrangler secret put AUTH_SECRET
   npx wrangler secret put GOOGLE_CLIENT_SECRET
   ```

3. Set `APP_URL` and, for Google, `GOOGLE_CLIENT_ID` in `wrangler.jsonc`,
   then build and deploy:

   ```bash
   pnpm build && pnpm --filter @kiwiteach/api exec wrangler deploy
   ```

### Email sign-in

The domain in `EMAIL_FROM` (kiwiteach.com) must be on Cloudflare DNS and
onboarded in **Compute → Email Service → Email Sending**. Until it is, the
email-code route answers "could not send" and Google sign-in still works.

### Google sign-in

In Google Cloud Console → **APIs & Services → Credentials → Create
credentials → OAuth client ID → Web application**, add the redirect URI
`<APP_URL>/api/auth/google/callback`. Put the client id in `wrangler.jsonc`
and the secret in `GOOGLE_CLIENT_SECRET`.

## Data moved from Supabase

Done once, in December 2026, with the scripts in `scripts/supabase-export/`
(each one says how to run it):

1. `export-tables.mjs` and `export-storage.mjs` copy every table (as NDJSON,
   with row counts checked) and every file of every bucket.
2. `generate-content-migration.mjs` wrote `0002_content.sql`; `load-d1.mjs`
   fills those tables (exam content: question bank, past papers, mock tests,
   syllabus) and rewrites storage links to `/files/<bucket>/<path>`.
3. `upload-r2.mjs` puts the public buckets' files in R2 `kiwiteach-files`
   (served at `/files/...`) and the full export, private buckets included, in
   R2 `kiwiteach-archive`.

4. `load-review-marks.mjs` loads the old question reviews and gives their
   reviewers the reviewer role (decision 0006).

Tables for features not rebuilt yet (old accounts, schools, tests, agent
chats, embeddings) are in the archive, not in D1. Each feature loads its rows
from there when it is rebuilt. People sign in again with the same email.

## Layout

| Path                 | What it is                                                                   |
| -------------------- | ---------------------------------------------------------------------------- |
| `apps/api`           | Worker: API under `/api/*`, sign-in, serves the web app                      |
| `apps/web`           | React app at `/app`: the old dashboard's frame, sections at `/app/<section>` |
| `apps/site`          | Public site (landing, tools, blog, NEET), served at `/`                      |
| `scripts`            | Checks, asset assembly, the Supabase export, bank grants, platform roles     |
| `packages/shared`    | API contract, roles, typed client                                            |
| `packages/db`        | D1 migrations, table types, tenant guard                                     |
| `packages/questions` | Question text, figure and matching-column rendering (site and app)           |
