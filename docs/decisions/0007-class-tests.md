# 0007: Class tests and question reports belong to a school

Status: accepted, December 2026

## Context

In the old app a test belonged to the teacher who made it (`tests.user_id`,
with folders), held its questions as JSON, and was built by a large client-side
generator (chapters, counts, difficulty, topics, repeat rules, layout, OMR,
variants). Teachers could report a bank question as out of syllabus or with a
wrong figure (`out_of_syllabus_question_flags`); reports were global, and the
generator skipped reported questions for everyone.

## Decision

- A class test belongs to a school (`class_tests`), and every staff member of
  the school sees its tests (permission `tests.write`: owner, admin, teacher).
  Its questions are rows (`class_test_questions`, ordered by `position`) that
  point at the bank, so corrections to a question reach every test using it.
- The API builds a test: for each chosen chapter it picks up to the asked
  number of random questions (optionally of one difficulty) from collections
  the school may use, skipping questions the school reported and preferring
  questions none of its tests has used. It says which chapters fell short.
  Replace swaps a question for another unused one from the same chapter and
  difficulty, in the same place.
- Reports are per school (`question_flags`): one school's report hides the
  question from that school's tests only. KiwiTeach operators see every report
  with the schools that sent it, correct the question, and dismiss the reports.
- The printable paper is a page of its own (`/app/paper-tests/<school>/<test>/print`)
  with the old app's layout panel beside a live preview. Printing uses the
  browser (Chrome's print to PDF is the target).
- **Layout** (`PaperLayout` in `packages/shared/src/paper-print.ts`): paper size
  (A4, Letter), the old paper fonts (Times, Helvetica, Computer Modern, which is
  KaTeX's own `KaTeX_Main`, Georgia, Lato if installed), font size, line
  spacing, one or two columns, margins, numbering style (`1.`, `Q1.`, `(1)`),
  marks per question, subject or chapter section headings, a cover page with
  editable instructions, header fields (exam name, class, date, duration, max
  marks), page numbers, the answer key with optional explanations, and an OMR
  sheet. A test saves its own layout (`class_test_layouts`, saved as the
  teacher changes it); without one it uses the school's default, which the
  owner sets from the paper ("Make school default"). Layouts are JSON whose
  every field has a default, so older saved layouts still read.
- **Branding on papers** (`school_paper_settings`, Settings > Branding, owner
  only): footer text, a faint logo watermark, and whether the logo shows on
  the test paper, the answer key and the OMR sheet. The footer and page
  numbers are CSS `@page` margin boxes; the answer key and OMR sheet are named
  pages with their own footer. The app's security policy allows no `<style>`
  tags, so the page rules are a constructed style sheet (`adoptedStyleSheets`).
- **Paper sets A to D** (`class_test_variants`, the old `test_variants`): set A
  keeps the test's order; the others shuffle questions within each subject
  (so subject sections stay together) and, optionally, each question's
  options. A set stores question ids and, per shuffled question, the option
  order, so the server decides once and every print agrees. Options that name
  other options ("all of the above", "both A and B") and assertion-reason
  questions keep their order. The pure functions in `paper-variants.ts` move
  the correct answer and option pictures with their options; questions added
  after the sets were made print last, removed ones drop out. The teacher
  prints one set or all of them; each set has its label on the paper, its own
  answer key and OMR sheet. Explanations are not rewritten, so a shuffled
  set's key notes that they name options as written.
- **Robust printing**: each question, figure and section heading avoids a page
  or column break inside it; pictures load eagerly and Print waits for fonts
  and pictures first; KaTeX (with mhchem) renders the same on screen and paper.

## Not yet

Topic-level picking, manual question choice, page-by-page preview (the
preview is one sheet per part; the browser paginates when printing), page
numbers that restart for each set, rewriting explanations for shuffled
options, reading filled OMR sheets, and loading the old app's tests (they belong to old accounts, not schools). The old app's 4
reports were made by staff while testing and are not loaded.
