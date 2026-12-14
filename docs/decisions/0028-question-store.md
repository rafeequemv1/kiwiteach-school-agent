# 0028: One question store for every exam and source

Status: accepted, December 2026

## Context

Past-year questions lived in `pyq_questions_neet` (132 NEET 2012 rows copied
from Supabase): options both as JSON and as `choice_a..d`, the answer both as
an index and a letter, "Biology" and "Botany" mixed, the question number only
inside `metadata`, full image paths. The owner wants papers of other exams
(JEE, IISER, CUET) and one home for every question, PYQ or written by us,
growing to lakhs and later crores of questions, cheaply, with nothing the
old tables held ever dropped.

## Decision

Migration 0094 adds six tables and a search index; 0095 drops
`pyq_questions_neet`. One schema for every exam: no exam gets its own table
or columns.

| Table             | One row per                                                                                                                                                                                                    | Key                                              |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| `exams`           | exam (`neet`, `jee-main`, `jee-advanced`, `iiser-iat`, `cuet-ug`), linked to its syllabus collection (`kb_id`)                                                                                                 | `id`, unique `slug`                              |
| `exam_papers`     | real paper: exam, year, session (`main`, `re-exam`, `phase-1`, `shift-2`), paper code (`''` when there is one version), date, language, duration, marks, marking scheme JSON, source note, `draft`/`published` | unique `(exam_id, year, session, paper_code)`    |
| `questions`       | question, whatever its source (`pyq`, `kiwiteach`, `ai`, `reference`, `import`)                                                                                                                                | `id` (random UUID)                               |
| `question_exams`  | exam a question serves (one question, NEET and JEE, no copy)                                                                                                                                                   | `(question_id, exam_id)`                         |
| `paper_questions` | numbered question of a paper, with the section as printed and optional marks                                                                                                                                   | `(paper_id, question_number)`                    |
| `question_tags`   | tag of a question (free-form and concept tags)                                                                                                                                                                 | `(question_id, tag)`, index `(tag, question_id)` |
| `questions_fts`   | FTS5 row of a question's readable text                                                                                                                                                                         | kept by triggers                                 |

### `questions` columns

First-class (filtered or sorted on):

| Column                                                         | Meaning                                                                                                                                                                       |
| -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                                                           | random UUID; never an autoincrement, so ids stay unique across shards                                                                                                         |
| `exam_id`                                                      | the primary exam (not null); every list and search is scoped by it                                                                                                            |
| `subject`                                                      | normalised: physics, chemistry, biology, mathematics, ... (Botany and Zoology are biology; the printed name stays in `paper_questions.section`)                               |
| `chapter_id`, `topic`, `class_level`                           | syllabus place (chapter of the exam's collection)                                                                                                                             |
| `question_type`                                                | `mcq_single`, `mcq_multi`, `numeric`, `assertion_reason`, `match`, `statement`                                                                                                |
| `content_format`                                               | `latex` (below)                                                                                                                                                               |
| `stem`, `options`, `answer`, `explanation`                     | the question: `options` is the only place for choices, `[{label, text, image_key?}]`; `answer` is `{"index": 2}`, `{"indices": [0, 2]}` or `{"value": 9.8, "tolerance": 0.1}` |
| `match_columns`                                                | matching questions: `{"a": [...], "b": [...]}` (below)                                                                                                                        |
| `images`                                                       | R2 keys in the FILES bucket (served at `/files/<key>`), not addresses                                                                                                         |
| `difficulty`, `visual_type`, `time_to_solve`, `quality_rating` | `easy`/`medium`/`hard`; the picture flag (`none`, `figure`, ...); seconds; 0–100                                                                                              |
| `source`, `status`                                             | where it came from; `draft`, `review`, `verified`, `retired`                                                                                                                  |
| `duplicate_of`, `retired_at`, `retired_by`, `retire_reason`    | dedupe and retirement (`wrong`, `duplicate`, `out_of_syllabus`, `other`)                                                                                                      |
| `content_hash`                                                 | sha256 of the readable stem and options (null until `rehash`)                                                                                                                 |
| `created_by`, `created_at`, `updated_at`                       | Unix seconds                                                                                                                                                                  |
| `legacy_table`, `legacy_id`                                    | where the row came from                                                                                                                                                       |
| `sample_key`                                                   | random practice sets start at a random point of it                                                                                                                            |
| `fts_rowid`                                                    | the row in `questions_fts` (triggers)                                                                                                                                         |

`meta` (JSON object) holds rarely queried provenance: prompt set id and
name, generation model and source, page number, source figure and its index,
figure layout and density, student batch, source passages, upload set, and
the old row's metadata. `meta` null fields are left out.

**Matching questions** (`match`): the two lists students read are in
`match_columns` (`{"a": ["Insulin", "Thyroxine"], "b": ["Pancreas",
"Thyroid"]}`), the coded choices in `options` (`"A-1, B-2"`, ...), and the
answer is `{"index": 0, "matches": {"A": "1", "B": "2"}}`. The lists are not in
`answer` because a test may withhold the answer but must show the lists.

A PYQ is a question that appears in a paper. A re-exam or another set that
repeats a question links the same row. Students see only `verified`
questions of `published` papers.

### Content format `latex`

Stem, option text and explanation are plain text or Markdown, maths in
`$…$` (inline) and `$$…$$` (display), chemistry in mhchem `\ce{…}`, diagrams
as images (R2 keys in `images` or an option's `image_key`).
`packages/questions` renders it (KaTeX + mhchem); its new `./validate` entry
checks it on the server with the renderer's cleanup and KaTeX settings, but
`throwOnError`:

- Physics: `A body of $m = 2\,\text{kg}$ moves at $v = \dfrac{d}{t}$. Its momentum is` with options `["$2v$", "$v/2$", "$4v$", "$v$"]`.
- Chemistry: `In $\ce{2H2 + O2 -> 2H2O}$, how many moles of $\ce{O2}$ react with $4$ mol of $\ce{H2}$?`
- With a figure: stem `Identify the part labelled X.`, `images: ["pyq-images/neet/2024/q3.png"]`, options `[{"text": "Xylem", "image_key": "pyq-images/neet/2024/q3-a.png"}, "Phloem"]`.

The copied 2012 rows use Unicode maths (m², 10⁵, °C); they render as text
and are kept as they are (`content_format` `latex`, nothing rewritten).

### Search

`questions_fts` (FTS5, `unicode61`) holds each question's readable text: SQL
in the triggers drops `$`, `\ce{`, `\text{`, `\frac` and braces and turns
H₂O into H2O, so "kg" or "H2O" finds LaTeX and Unicode text alike. Triggers
on `questions` keep it in step; the API only reads it (`f.body match …`).

### Access

All seven tables are public content written only by operators, as
`pyq_questions_neet` was; routes show students only published papers'
verified questions. Routes never query the question tables themselves:
`apps/api/src/lib/question-store.ts` is the repository, and `storeFor(db,
exam)` returns the database that holds an exam's questions (today always the
one D1 database). `pyq-admin.ts`, `pyq-public.ts`, `question-import.ts` and
`question-store-admin.ts` build on it, each scoped to one exam. Background
jobs that walk every question (embeddings backfill, figure import) are the
only cross-exam readers.

## Every old column: where it lands

### `pyq_questions_neet` (migration 0094 does this now)

| Old column                                   | New place                                                                                                 |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `id`                                         | `questions.id` (same id) and `legacy_id`; `legacy_table` = `pyq_questions_neet`                           |
| `created_at`, `updated_at`                   | same, as Unix seconds                                                                                     |
| `question_text`                              | `stem`                                                                                                    |
| `options`, `choice_a..d`                     | `options`: the JSON array when it has entries (strings or `{text                                          | html}`), else the choices |
| `correct_index`                              | `answer` `{"index": n}`                                                                                   |
| `correct_answer`                             | fills `answer` only when the index is missing; the raw letter in `meta.correct_answer`                    |
| `explanation`, `difficulty`, `time_to_solve` | same columns (difficulty lower case)                                                                      |
| `question_type`                              | `question_type` (`reasoning` → `assertion_reason`, else `mcq_single`)                                     |
| `question_format`                            | `visual_type`, and `meta.question_format`                                                                 |
| `subject_name`                               | `paper_questions.section` as printed; `subject` normalised                                                |
| `chapter_name`                               | `chapter_id` when the NEET syllabus has it, else `topic`                                                  |
| `topic_tag`                                  | `topic`                                                                                                   |
| `class_name`                                 | `class_level`                                                                                             |
| `year`, `paper_code`                         | `exam_papers.year`, `paper_code` (session `main`)                                                         |
| `source_exam`, `kb_id`                       | the exam (NEET) and `meta.source_exam`, `meta.kb_id`                                                      |
| `metadata`                                   | `paper_questions.question_number` (from `source_question_number`) and all of it in `meta.legacy_metadata` |
| `image_url`                                  | `images` (`/files/` stripped)                                                                             |
| `source_figure_url`                          | `meta.source_figure_url`                                                                                  |
| `uploaded_by`                                | `created_by` when that user exists here; always `meta.uploaded_by`                                        |
| `upload_set_id`                              | `meta.upload_set_id`                                                                                      |
| `sample_key`                                 | `sample_key`                                                                                              |
| `tags`                                       | `question_tags`, one row per tag                                                                          |

Two rows with the same paper and number that are identical (stem, options,
answer) are one question uploaded twice: the earliest (`created_at`, then `id`)
is the paper question; the later one is still copied (same id, `legacy_id`)
but `retired`, `retire_reason` `duplicate`, `meta.retire_note` "exact
duplicate in source", `duplicate_of` the kept id, and it is not in
`paper_questions`. A missing number, or one a different question already
uses, goes after the paper's highest; the row stays a `draft`. Status is
`verified` when the row has text, two or more options, an answer among them
and its own printed number.

Production (checked before deploying): 132 rows, 0 index/letter mismatches,
3 without an answer, Physics 1-14 each uploaded twice, and 91-98 used by both
Biology and Chemistry. After 0094: 132 `questions`, 14 retired copies, 118
`paper_questions`. Each of 91-98 that both subjects really use moves the later
(Chemistry) question after 120 as a draft, so drafts = 3 + that count and
verified = 115 - that count (113 and 5 in the test, which collides on 91 and
92). Run
`POST /api/admin/question-store/rehash` after deploying to fill
`content_hash`. Before deploying, see what production has (read-only):

```sql
-- index and letter disagree (the index is kept)
select id, correct_index, correct_answer from pyq_questions_neet
where correct_index is not null and upper(trim(correct_answer)) in ('A','B','C','D')
  and instr('ABCD', upper(trim(correct_answer))) - 1 <> correct_index;
-- repeated or missing numbers (exact copies are retired, others become drafts)
select json_extract(metadata, '$.source_question_number') n, count(*) from pyq_questions_neet
group by n having count(*) > 1 or n is null;
```

0095 renames figure-import issues to the new columns and drops the table.

### `question_bank_neet` (phase 2, next branch)

| Old column (non-empty of 9,258)                                                                                  | New place                                                                                                                  |
| ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `id`                                                                                                             | `id` (kept), `legacy_table` = `question_bank_neet`                                                                         |
| `chapter_id` (7,590)                                                                                             | `chapter_id`; `exam_id` from the chapter's collection's exam                                                               |
| `chapter_name`, `subject_name`, `class_name`                                                                     | from the chapter when set (`subject` normalised, `class_level`); otherwise `subject`, `class_level` and `topic` from these |
| `question_text`                                                                                                  | `stem`                                                                                                                     |
| `options`, `option_image_urls` (906)                                                                             | `options` `[{label, text, image_key}]`                                                                                     |
| `correct_index`                                                                                                  | `answer.index`                                                                                                             |
| `column_a`, `column_b` (623)                                                                                     | `match_columns` `{a, b}`                                                                                                   |
| `correct_matches` (508)                                                                                          | `answer.matches`                                                                                                           |
| `question_type`                                                                                                  | `mcq_single`, `assertion_reason`, `match`, `statement`                                                                     |
| `difficulty` (5,629)                                                                                             | lower case                                                                                                                 |
| `explanation` (5,629)                                                                                            | `explanation`                                                                                                              |
| `figure_url` (3,222), `stem_image_urls` (3,190)                                                                  | `images` (keys)                                                                                                            |
| `source_figure_url` (48), `source_figure_index` (73)                                                             | `meta.source_figure_url`, `meta.source_figure_index`                                                                       |
| `page_number` (220)                                                                                              | `meta.page_number`                                                                                                         |
| `topic_tag` (9,258)                                                                                              | `topic`                                                                                                                    |
| `user_id` (220)                                                                                                  | `created_by`                                                                                                               |
| `prompt_set_id` (981), `prompt_set_name` (5,521), `prompt_generation_source` (1,416), `generation_model` (5,023) | `meta` (same names)                                                                                                        |
| `source`                                                                                                         | `source` (`ai`, `kiwiteach`) and `meta.source` when it does not map                                                        |
| `visual_type`                                                                                                    | `visual_type`                                                                                                              |
| `figure_layout`, `figure_high_density`                                                                           | `meta`                                                                                                                     |
| `student_batch`                                                                                                  | `meta.student_batch`                                                                                                       |
| `concept_index`                                                                                                  | `question_tags` `concept:<n>`                                                                                              |
| `tags` (6,759)                                                                                                   | `question_tags`                                                                                                            |
| `time_to_solve` (2,741), `quality_rating` (0)                                                                    | same columns                                                                                                               |
| `source_passages` (4,421)                                                                                        | `meta.source_passages` (or R2, below)                                                                                      |
| `retired_at`, `retired_by`, `retire_reason`, `duplicate_of`                                                      | same columns; `status` `retired`                                                                                           |
| `stem_hash`                                                                                                      | `content_hash` (recomputed)                                                                                                |
| `sample_key`, `created_at`                                                                                       | same (to Unix seconds)                                                                                                     |

Other tables, phase 2: `reference_questions` maps the same way (`source`
`reference`; `exam`, `year`, `paper_code`, `source_number` become
`exam_papers` + `paper_questions` when known; `source_name`,
`import_format` to `meta`; `promoted_question_id` goes, promotion is a status
change). `b2c_mock_test_questions` (`stem_html`, `options` `[{key, html}]`,
`correct_key`, `explanation_html`) needs `content_format` `html` and a
`mock_test_questions` link (`mock_test_id`, `sort_order`, `question_id`).
`school_questions` and `class_test_own_questions` stay separate: a school's
private questions belong to that school (`school_id`, guard-pinned) and must
never be readable by others, so they keep their table, with the same column
shapes as `questions` so the renderer and paper builders treat both alike.

Steps for phase 2:

1. Guard first: `questions` becomes licensed, not public: readable through
   `chapter_id` → `chapters` → the school's collections (as
   `question_bank_neet` is today) or `exam_id` → `exams.kb_id`; the public
   PYQ pages read through published papers (a rule or a view). This is the
   main design task.
2. Migration: `content_format` `html`, `mock_test_questions`.
3. Copy `question_bank_neet` (ids kept), then `reference_questions` and mock
   questions; prove counts on a copy as 0094's test does.
4. Switch readers (~40 files read `question_bank_neet`) one feature at a time
   behind the same API shapes, through `storeFor`.
5. Embeddings to Vectorize; then drop the old tables in a later migration.

## Adding an exam or a paper

1. A new exam is one row in `exams` (a migration, or SQL by an operator):
   slug, name, body, the syllabus collection as `kb_id`.
2. A paper is a JSON import, `POST /api/admin/question-store/import`
   (operators, up to 250 questions and 4 MB per call):

```json
{
  "exam": "jee-main",
  "paper": {
    "year": 2025,
    "session": "shift-1",
    "examDate": "2025-01-22",
    "durationMinutes": 180,
    "markingScheme": { "correct": 4, "wrong": -1 },
    "status": "draft"
  },
  "questions": [
    {
      "number": 1,
      "section": "Physics",
      "subject": "Physics",
      "chapter": "Units and Measurement",
      "stem": "…$\\dfrac{1}{2}mv^2$…",
      "options": ["…", "…", "…", "…"],
      "answer": { "index": 2 },
      "explanation": "…",
      "images": ["pyq-images/jee-main/2025/s1-q1.png"],
      "tags": ["kinematics"],
      "timeToSolve": 90
    }
  ]
}
```

It upserts the paper and each question by paper and number, so sending
the file again changes nothing. A question whose text and options match
one of the exam's questions is linked, not copied (`reused`,
`duplicateOf`). Maths KaTeX cannot render, a missing answer or a chapter
outside the syllabus keeps the question a draft and says why
(`renderErrors`, `notes`). Set `"status": "published"` (import again) to
show the paper. Without `paper` it imports a question set (`source`
`import` by default); `alsoExams` links the questions to other exams.
Upload images to R2 first and give their keys.

## Scale

**Bytes per question**, all in: the row about 1.5 KB (stem 300 B, options
350 B, explanation 400 B, meta 150 B, the rest 300 B), its indexes 0.5 KB,
`question_exams` 0.25 KB, tags 0.1 KB, the FTS index and text about 2 KB:
**about 4.5 KB**. One 10 GB D1 database holds about **20 lakh** questions;
plan to split well before, at **about 6 GB (12–13 lakh questions)**.

| Questions | D1 size | Databases          |
| --------- | ------- | ------------------ |
| 1 lakh    | 0.45 GB | 1                  |
| 10 lakh   | 4.5 GB  | 1                  |
| 1 crore   | 45 GB   | 6–8, by exam group |

NEET adds about 180–200 questions a year (~3,000 since 2011), JEE Main ~90
per shift with ~10 shifts a year: PYQs stay small; the bulk will be our own
and AI questions. Reads are billed per row read, so every list is an index
range with keyset paging (`where (created_at, id) < (?, ?) order by
created_at desc, id desc limit 20`), never a large `offset`.

| Query                                                   | Served by                                                                                                                    |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| an exam's papers by year                                | unique `exam_papers (exam_id, year, session, paper_code)`                                                                    |
| a paper in order                                        | `paper_questions` primary key `(paper_id, question_number)`                                                                  |
| where a question appears                                | `paper_questions_question (question_id)`                                                                                     |
| an exam's questions by status and subject, newest first | `question_exams_subject (exam_id, status, subject, created_at, question_id)`, covered                                        |
| … by chapter                                            | `question_exams_chapter (exam_id, status, chapter_id, created_at, question_id)`, covered                                     |
| a chapter's questions, by difficulty                    | `questions_chapter (chapter_id, status, created_at, id)`, `questions_chapter_difficulty (chapter_id, difficulty, status)`    |
| by type and difficulty                                  | `questions_kind (exam_id, question_type, difficulty, status)`                                                                |
| by subject / by source (AI drafts to review)            | `questions_subject (exam_id, subject, status, created_at, id)`, `questions_source (exam_id, source, status, created_at, id)` |
| duplicates in an exam                                   | `questions_hash (exam_id, content_hash)`; `questions_duplicate (duplicate_of)`                                               |
| one author's questions                                  | `questions_author (created_by, created_at)`                                                                                  |
| a tag                                                   | `question_tags_tag (tag, question_id)`                                                                                       |
| old ids                                                 | unique `questions_legacy (legacy_table, legacy_id)`                                                                          |
| text search                                             | `questions_fts`                                                                                                              |

`visual_type`, `time_to_solve` and `quality_rating` filters ride on these
ranges (they narrow an exam's or chapter's rows; an index of their own would
cost writes for little).

**Sharding (not built).** The store splits by exam group, each group its own
D1 database with the same schema: medical (NEET, AIIMS-style), engineering
(JEE Main, JEE Advanced, state CETs), others (IISER, CUET, ...). `exams`,
`exam_papers` and the syllabus stay copied to every shard or in the main
database. Because every question carries `exam_id`, every route already
passes the exam and uses `storeFor`, and ids are random UUIDs, splitting is a
copy of rows by `exam_id` plus a change to `storeFor` mapping the exam to its
shard's binding. A question shared by exams in two groups (NEET and JEE
chemistry) lives in its primary exam's shard; the other shard gets a copy
with a shared `canonical_id` (a column added then) so edits can be fanned
out and analytics de-duplicated. Shared questions within one group need
nothing (`question_exams`). FTS lives in each shard (its triggers come with
the schema), and similarity search moves to Cloudflare Vectorize, one index
per shard keyed by question id with exam, subject and chapter as metadata;
`question_embeddings` in D1 is not extended.

**Keeping rows lean.** If rows grow (long worked solutions, source passages),
move them to R2 (`explanations/<question id>.md`) and keep only the key in
`meta`; the question row and its indexes stay small. Retired questions can be
archived to R2 as JSON and deleted when space is needed.

**Backups.** D1 cannot export a database that has a virtual table, so
`wrangler d1 export` no longer works on the whole database; D1 Time Travel
(30 days) is the backup. `scripts/backup-unused-tables.sh` now skips the
empty `platform_skills`, so the deploy does not call export. To export
anyway, drop `questions_fts` first, then re-create it (0094's search
statements run again safely) and refill it with one `insert … select` from
`questions` that also resets `fts_rowid`.

## Consequences

- One shape for every question; new exams and papers need no schema change.
- The public PYQ pages and APIs keep their URLs and row shapes
  (`/api/public/pyq/year-counts`, `/api/content/pyq/*`, now with `?exam=`,
  NEET by default; the site needs no change).
- Public PYQ rows have no `chapter_name` (chapters are licensed content).
- The manager works on one exam at a time (`?exam=`, NEET by default); its
  free-text exam must name an exam in `exams`, and its chapter must be in
  that exam's syllabus.
