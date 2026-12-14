# 0016: Content tools for operators

Status: accepted, December 2026. `question_bank_neet` was replaced by the
shared question store and dropped in migration 0097 (decision 0028); the
rules here now apply to `questions`.

## Context

Decisions 0005 and 0006 made the question bank readable by schools and
reviewable by paid reviewers, but nobody could put questions into it, take a
bad one out, or keep the syllabus without SQL. The old admin console did this
with its Question DB, Question Bank import panels, PYQ manager and Syllabus
manager, much of it through Gemini (extraction from Word and Mathpix
exports, enrichment). The new build runs on Cloudflare only.

## Decision

All of this is for KiwiTeach operators (`asPlatform(['operator'])`), in a
**Content** tab of the question bank page: Import, Duplicates, Retired,
Syllabus and PYQ. Reviewers and school users get 403 from every route.

**Import** (`POST /api/admin/content/import`)

- The browser reads the file and shows a preview before anything is saved:
  CSV or XLSX with a header row (a CSV template is offered; columns
  `question, option_a..option_d, correct, explanation, difficulty, type,
  topic, chapter, source, figure_url`), Word `.docx`, Mathpix exports
  (`.html`, `.md`/`.mmd`) or pasted text.
- XLSX and DOCX are zips; they are opened with the platform's
  `DecompressionStream`, no library. Word text goes through a port of the old
  app's deterministic MCQ extractor (numbered questions, `(A)–(D)`/`(1)–(4)`
  options, `Ans:` and `Solution:` lines). Unlike the old one it does not guess
  (A) when the answer line is missing: the preview flags it. Pictures in Word
  files are not imported (give a figure URL in a spreadsheet instead); Office
  equations come through as their plain text.
- The preview flags: no question, fewer than 2 options, missing or impossible
  answer, unknown chapter (matched by name within the collection, or a chapter
  chosen for the whole file), bad difficulty, type or figure URL, the same
  stem twice in the file, and a stem already in the collection. Only rows
  without problems are imported.
- Rows go up in requests of at most 50 rows and about 48 KB (the API's body
  limit is 64 KB). The server checks every row again, skips stems the
  collection already has (so a chunk sent twice adds nothing), and inserts
  with 5 rows per statement: 18 values are bound per row and D1 allows 100;
  constant columns are written as literals.
- Imported questions have no review mark, so they join the review queue
  (decision 0006) like any other unreviewed question. `source` is
  `import:<format>`; the year/source column goes into `tags`.

**Duplicates.** `question_bank_neet.stem_hash` (migration 0030) is a 53-bit
hash of the stem normalised to lowercase letters and digits, without HTML and
LaTeX formatting (`packages/shared/src/content-tools.ts`, the same code in
the browser and the Worker). Imports and edits set it; old rows are indexed
on demand from the Duplicates tool, 200 per request. The finder lists up to
50 groups with the same hash in a collection and says whether the options are
the same too. "Keep this, retire the others" retires the rest as duplicates
of the kept question.

**Retire, not delete.** `retired_at`, `retired_by`, `retire_reason`,
`duplicate_of` (migration 0030). A retired question disappears from the
teachers' bank, chapter counts, the review queue and question picking for new
class tests (and so online exams), but its row stays, so tests, exams and
attempts that already used it still read it. Retiring also clears the
schools' reports on it. Operators retire from the reports inbox (one or many
at once) and from the duplicate finder, see retired questions per collection
and restore them.

**Syllabus.** Operators add chapters to a collection (reusing the class and
subject ids of a sibling chapter), rename them (questions' `chapter_name`
follows) and reorder them within a subject (`chapter_number`). Topics are a
new table, `chapter_topics` (migration 0031), ordered per chapter; renaming a
topic also renames it on the chapter's questions. Topic names found on
questions but not in the list are offered for adding. `chapters` gets
`platformWrite: ['operator']` (keys `id`, `kb_id`); `chapter_topics` is read
through `chapters` like the rest of the licensed bank.

**PYQ manager.** Browse past-year questions by year, subject and text, add
and correct them. `pyq_questions_neet` gets `platformWrite: ['operator']`.
Writes fill both of the old layouts (`options` JSON and `choice_a..d` /
`correct_answer`) so the public PYQ pages keep working.

**AI suggestions.** In the operator's question editor, "Suggest explanation"
and "Suggest difficulty & topic" call Workers AI (the chat model) and show
the result; it fills the form only when the operator uses it, and is saved
only with the form. The cost is reserved and settled against the
platform-wide monthly ceiling only (`reservePlatformAiSpend`), since no
school is involved; for that, `ai_platform_spend` gets
`platformWrite: ['operator']`. The editor can now set a question's topic.

## Not done

- **Mathpix API.** The old app never called Mathpix: operators converted
  PDFs in the Mathpix app and uploaded the exported HTML or Markdown, which
  the import reads. So no `MATHPIX_APP_ID`/`MATHPIX_APP_KEY` support was
  added.
- XLSX template download (the CSV template opens in Excel), Word pictures,
  matching-column import, old `.doc` files and PDF text extraction.
- Gemini-based extraction, enrichment and "forge" generation: no external AI
  providers.
- Deleting chapters and the old syllabus sets (`syllabus_sets`,
  `syllabus_entries`) stay untouched and unreachable.
