# 0024: Knowledge bases and AI generation

Status: accepted, December 2026. `question_bank_neet` was replaced by the
shared question store and dropped in migration 0097 (decision 0028); the
rules here now apply to `questions`.

## Context

The old admin console had **Knowledge** and **Knowledge explorer** (collections,
chapters and each chapter's PDF in Supabase Storage, with its text in
`chapters.raw_text`), **Question DB** and **Batch Forge** (Gemini wrote
questions for one or many chapters from that text, straight into
`question_bank_neet`), **Study Materials** (AI notes) and the prompt studio's
`kb_prompt_sets`. The rebuild already had the collections' syllabus (decision
0016), study materials (decision 0023) and the review queue (decision 0006).

## Decision

All of it is for KiwiTeach operators only (`asPlatform(['operator'])`); the
new tables are operator-only in the guard (platform read and write, nothing
else). Admin gets a **Libraries** group with **Knowledge** and **Question DB**.

- **Collections**: operators create, rename (with an exam tag, migration 0060)
  and delete `knowledge_bases`. A collection with any question (live or
  retired) cannot be deleted; otherwise its chapters, files, materials,
  grants, prompt sets, jobs and drafts go with it, and their R2 objects are
  deleted. New collections are not in the catalog; schools get them by grant.
- **Files** (`kb_files`): PDF, .txt or .md per chapter, up to 25 MB, raw body
  upload with its own body limit, first bytes checked. Stored in R2 at
  `knowledge/<kb>/<id>`. The text is read on upload (PDFs with Workers AI
  `toMarkdown`, text as is), capped at 400,000 characters and kept in R2 at
  `knowledge/<kb>/<id>.txt`, not in D1. A failed read keeps the file and can be
  retried. A chapter's AI context is its `raw_text` plus its files' text; each
  request sends one 16,000-character window, moving through the text chunk by
  chunk so questions cover the whole chapter.
- **Generation** (`kb_gen_jobs`, `kb_gen_items`, `kb_question_drafts`): a job
  has a type, counts per difficulty, an optional topic and prompt set, and one
  item per chapter (one chapter from the explorer, up to 30 in the batch
  forge). Chunks of at most 5 questions run one Workers AI request each with
  `ctx.waitUntil` after a response, holding the job's 45-second lease; the next
  chunk starts when someone looks at the job, and the page polls every 3 s
  while one runs. A chunk the platform cuts off just lets its lease expire and
  is tried again. No Durable Object: jobs need no state beyond D1, and this
  keeps every request inside normal Worker limits. Each request reserves and
  settles against the platform-wide monthly AI ceiling
  (`reservePlatformAiSpend`), like the operators' other AI tools; hitting the
  ceiling stops the job.
- **Drafts, not questions**: generated questions land in
  `kb_question_drafts`. An operator edits, regenerates, discards or approves
  each (or many at once). Approving copies it into `question_bank_neet` with no
  review mark, so it waits in the review queue (decision 0006), with
  `source = 'ai_generated'`, the model and the prompt set recorded; a stem the
  collection already has is refused.
- **Study notes**: "Generate with AI" writes Markdown notes for a chapter from
  the same context and saves them as a `note` study material (decision 0023),
  so schools see them like any other.
- **Prompt sets** (`kb_prompt_sets`, `kb_prompt_versions`, migration 0061):
  named sets for one collection or all, with sections (style, difficulty,
  wrong options, explanations, LaTeX, notes). Versioned like the chat prompts
  (decision 0021): one draft and one published version, older ones archived;
  reverting publishes an old version as a new one. Empty sections use the
  built-in text; the output format the API parses stays in code.

## Update: Word files (migration 0090)

Knowledge files may also be .docx and .doc. Their text comes from Workers AI
document conversion; when that fails or returns nothing (and always with the
fake model) a .docx is unzipped in the Worker and word/document.xml read,
and a .doc falls back to its UTF-16 text runs. The first bytes must be a zip
(.docx) or an OLE file (.doc).
