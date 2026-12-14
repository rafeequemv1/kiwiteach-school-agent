# 0023: Study materials and reference questions

Status: accepted, December 2026. `question_bank_neet` was replaced by the
shared question store and dropped in migration 0097 (decision 0028); the
rules here now apply to `questions`.

## Context

The old admin console had two more content sections. **Study Materials**
(`study_materials`, a private `study-materials` bucket) held handwritten,
image and short notes that Gemini or OpenAI drew from a prompt, page by page,
with a PDF export. Its rows had a `visibility` column, but row-level security
let only admins read them, and no school, teacher or student screen ever
showed them. **Reference Questions** (`reference_questions`,
`reference_question_sets`, `reference_upload_sets`, a public
`reference-question-images` bucket) was the operators' bank of source-paper
questions: Mathpix Word, HTML and Markdown exports and paper HTML went
through Gemini into drafts, which were committed as reference rows and used as
style samples for generation.

Neither table was moved into D1. The Supabase export keeps every row (NDJSON
in the private `kiwiteach-archive` R2 bucket, `tables/`) and every file
(`storage/<bucket>/...`); the public reference images are also in
`kiwiteach-files` under `reference-question-images/`.

## Decision

Both are rebuilt as operator tools in the question bank's **Content** tab
(`asPlatform(['operator'])`, decision 0016). Reviewers and school users get
403 from every write.

**Study materials** (`study_materials`, migration 0055)

- A material belongs to a collection (`kb_id`) and optionally one of its
  chapters (the knowledge-base chapters, `chapter_id`). Kinds: `pdf` and
  `image` (a file), `link` (an https address) and `note` (text, LaTeX in
  `$…$`). Table checks enforce which columns each kind has.
- Files go up as the raw request body of `POST /api/admin/materials/upload`,
  details in the query string, exempt from the API's 64 KB limit with their
  own: PDF, PNG, JPEG or WebP (the old bucket's types), at most 50 MB (the old
  bucket's limit), and the first bytes must match the declared type. They are
  stored in R2 (`FILES`) at `study-materials/<kb>/<id>`; the key never leaves
  the server. Deleting a material deletes its file.
- **Visibility follows the question bank grant rules** (decision 0005,
  migration 0034): a school sees a collection's materials exactly when the
  collection is in `school_question_banks` for it (catalog, grant, or the
  school's plan). The guard rule reads `study_materials` only through
  `school_question_banks` pinned to the school, as for chapters. A collection
  the school cannot use answers 404, as does a material in one.
- Staff (`questions.read`: owner, admin, teacher) see a chapter's materials
  and the collection-wide ones above the chapter's questions in the question
  bank. Students do not: the old app never showed materials to anyone but
  admins, and schools did not add their own, so neither is added here.
- Downloads are Worker routes, never bucket URLs:
  `GET /api/schools/:schoolId/materials/:materialId/file` checks membership,
  permission and the grant on every request; operators use
  `/api/admin/materials/:id/file`. Responses are attachments with
  `cache-control: private, no-store`, `nosniff` and a sandboxing CSP.

**Reference questions** (`reference_questions`, migration 0056)

- Only operators reach the table (guard: platform read and write, nothing
  else). A row has the question, options (0 to 6), answer (may be unknown),
  explanation, type, difficulty, subject, topic, exam, year, paper code, the
  question's number in the paper, the source file's name, an https figure
  URL, and optionally a chapter (and so a collection).
- **Import** reads the file in the browser with the content tools' parsers
  (decision 0016): Mathpix HTML (MathML keeps its TeX annotation; MathJax
  drawings are dropped; `\( \)` and `\[ \]` become `$…$`), Mathpix Markdown,
  a paper's own HTML, Word and pasted text, then the deterministic MCQ
  extractor. The first https picture in a question becomes its figure URL.
  Exam and year are guessed from the file name. Missing options or answers
  are flagged but allowed; only empty questions and repeats within the file
  are held back. Rows go up 50 at a time; stems already in the reference bank
  (by `stem_hash`) are skipped, so a chunk sent twice adds nothing.
- Browse by exam, year, subject, chapter, text and whether a question is in
  the bank; edit and tag in place.
- **Promote** copies one question into a chapter of `question_bank_neet`
  with no review mark, so it waits in the review queue (decision 0006).
  The bank row's `source` is `reference:<id>` and the reference row keeps
  `promoted_question_id`. A question needs two options and an answer first;
  a stem the collection already has is refused, as is promoting twice.
- **Draft similar** asks Workers AI for a new question testing the same idea.
  The reply fills an editor; nothing is saved unless the operator saves it,
  as a new reference question (format `draft`). The cost is reserved and
  settled against the platform-wide monthly AI ceiling only
  (`reservePlatformAiSpend`), like the content tools' suggestions.

**Old data.** `scripts/supabase-export/load-reference-questions.mjs <dir>`
loads `reference_questions.ndjson` from the archive (old ids kept, so it can
run twice; collection kept if it exists, chapter matched by name; format
`archive`). It has not been run against production: an operator runs it
(`--sql-only` writes the SQL to check first).

## Not done

- AI-drawn notes (Gemini and OpenAI image generation) and their PDF export.
  The old `study_materials` rows were such drafts, visible only to admins,
  so they are not loaded; their files stay in the archive.
- Gemini extraction of reference sets (`reference_question_sets`,
  `reference_upload_sets` and their stored Word files), embeddings, and
  generation from references. Pictures inside Word and HTML files are not
  copied into R2; figures keep their old https addresses, which the app's CSP
  does not load, so the editor links to them.
- Previews of PDFs and images in the browser (files always download), and
  schools' own materials.

## Update: copying outside figures (migration 0089)

Admin > Question table > Figures finds figure addresses that are not ours
(question bank, past papers, reference questions, chapter figure lists:
url, JSON and text fields) and copies them into R2 as a JobRunner job
(`figures.import`, resumable). Each image is fetched https-only through the
MCP SSRF guard (public hosts, names resolved, redirects checked per hop),
within 10 s and 5 MB, and must be a PNG, JPEG, WebP, GIF or SVG. It is
stored at `question-figures/imported/<sha256 of address>.<ext>` (served by
`/files/`), so the same address is fetched once; old Supabase public-bucket
addresses whose file is already in R2 are only rewritten. Reference
`image_url` must stay absolute https, so it gets `<APP_URL>/files/...`.
Failures are left unchanged and logged in `figure_import_issues`.
