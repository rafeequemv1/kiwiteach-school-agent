# 0026 Admin trimmed: blog management, branding and the "AI & labs" group removed

Status: accepted, December 2026

## Context

The platform admin had grown pages the owner no longer wanted to keep: the
Blog editor (decision 0022) and the whole "AI & labs" group (Prompts, Mock
tests, Quality check, Skills catalog, DB assistant, App architecture, and the
LaTeX, SMILES and OMR labs), plus a real-AI model eval runner (decision 0025).
Each carried routes, contracts, tests and smoke checks.

## Decision

Removed, with their code, contracts, strings, tests and smoke checks:

- **Blog management** (0022): the admin page, editor, AI helpers, image
  uploads and the Worker-rendered public blog. The blog is static again.
- **Prompts** (0021): the editor, its routes and the override plumbing. The
  chat always builds its prompt from the sections in `ai/prompt.ts` with
  `FIXED_RULES` after them, and records `PROMPT_VERSION` with each answer.
- **Mock tests** admin page (0012) and its two operator routes. Students'
  mock tests in the app and the public NEET/IISER mock tests are unchanged.
- **Quality check**: the page, its routes, `lib/quality*.ts` and the
  `quality` background job kind. A run of that kind still stored in a job
  object ends at its next alarm. Admin → Embeddings and bulk enrichment stay.
- **Skills catalog**: the admin page, the platform skill routes and the
  teacher's "From KiwiTeach" install list. Teachers' own skills are unchanged.
- **DB assistant**: the page, routes and fixed tools, and the recording of
  server errors in `app_errors`, which only it read.
- **App architecture** page and its diagrams.
- **LaTeX, SMILES and OMR labs**. Question rendering (KaTeX, the site's
  SMILES drawing) and teachers' OMR reading of class tests are unchanged; the
  `smiles-drawer` package left the web app with the SMILES lab.
- **Model evals** (0025): `apps/api/evals` and `pnpm eval`.
- **Platform branding** (0021): Admin → Branding, its preview and token map,
  `GET /api/public/platform-branding`, the logo routes and
  `PATCH /api/admin/platform/branding`. The app shell, sign-in page, document
  titles and emails use the built-in name, colours, support address and logo
  (`DEFAULT_PLATFORM_BRANDING`, `MAIL_BRAND` in `auth/mailer.ts`). Each
  school's own branding (0012) is unchanged.

**No table is dropped.** Migrations are append-only and the rows may still
matter. `blog_posts`, `prompt_versions`, `question_quality_checks`,
`question_quality_findings`, `app_errors`, `platform_skills` and
`platform_branding` keep their
data but lose their types and guard rules, so the API cannot reach them
(`packages/db/src/schema-unreachable.ts`). `ai_skills.platform_skill_id`
stays as a column; nothing sets it now. The guard's `visibleWhen` rule kind
went with its last users (blog posts and platform skills).

## Consequences

- Changing the chat's prompt is a code change with its tests.
- Publishing or pricing a mock test, and finding questions that render
  badly, are done in the database or the question table for now.
- If one of these features comes back, its table is already there; it needs
  types, a guard rule and new routes.

## Update, December 2026: one Question DB page

The owner asked for a single page for the questions. Admin → Question DB now
picks a bank (NEET, IISER…), shows what it holds as graphs
(`/api/admin/question-stats`) and opens the question table inside it. Removed
from the admin: the Question DB forge, drafts and prompt sets, the Question
store page, Embeddings, and the Class tests and Online tests links. Their
API routes and background jobs stay, because the teachers' AI tools share
that code.

Past-paper questions on topics the syllabus dropped (`meta.syllabus = 'old'`)
and chapters with `status = 'removed'` can be browsed and picked by hand;
automatic picks and practice leave them out (`currentSyllabusSql`).
