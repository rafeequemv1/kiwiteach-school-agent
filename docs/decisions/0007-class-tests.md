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

## Later: the old explorer and creator (migrations 0020, 0021)

- **Folders** belong to a school (`class_test_folders`), not a teacher, and
  nest three deep (the old app allowed any depth; nobody used more). Deleting
  a folder deletes the folders inside it and moves its tests out, by foreign
  key. Tests move singly, by dragging onto a folder, or in bulk.
- **Status, date and classes**: a test is draft, ready, scheduled or done
  (`class_tests.status`), may have a day (`scheduled_on`, YYYY-MM-DD, the
  school's calendar day, so no time zone is stored) and the classes it is for
  (`class_test_classes`). As in the old board, a scheduled test whose day has
  passed shows as done, and dropping a card on a board column sets its status.
  The calendar shows tests on their scheduled day. Duplicate copies the
  questions, folder and classes as a draft without a date.
- **The creator** takes, per chapter, topics (`topic_tag`), and counts of each
  difficulty, question style (MCQ, assertion and reason, matching,
  statements: the bank's `question_type` spellings in `QUESTION_KINDS`) and
  figure questions; the browser turns the paper's percentages into those
  counts. The API fills the scarcest slots first from questions unused by the
  school, then any slot, and only then ignores the mix to reach the count.
  Questions picked by hand come first. A test may have 120 chapters and 300
  questions.
- **The paper** replaces a question from the same chapter with the same
  difficulty and style by default, or another difficulty, style, the same
  topic, or anything. Reordering, adding by hand, and Undo and Redo (in the
  session) all send the whole ordered list.
- **Blueprints** (`exam_blueprints`) replace the old exam paper profiles. They
  are KiwiTeach's, edited by operators under Admin, not per collection:
  subjects with counts, an optional class filter and chapter weights by name,
  and the paper's mix. "Start from blueprint" asks the API to spread each
  subject's count over the chosen collection's chapters by weight (capped at
  what each chapter has). No profiles survived in the old app's data, so the
  migration seeds NEET, JEE Main and a CBSE unit test.
- **Settings → Database** shows, per collection and chapter, the questions the
  school may use (less those it reported), how many its tests used (all, or
  one class's) and how many are left.

## Not yet

Topic-level picking, manual question choice, page-by-page preview (the
preview is one sheet per part; the browser paginates when printing), page
numbers that restart for each set, rewriting explanations for shuffled
options, reading filled OMR sheets, and loading the old app's tests (they belong to old accounts, not schools). The old app's 4
reports were made by staff while testing and are not loaded.
Layout options (columns, font size), OMR sheets and paper variants (printing
is its own piece of work), loading the old app's tests (they belong to old
accounts, not schools), and AI replacements. The old app's 4 reports were made
by staff while testing and are not loaded.
