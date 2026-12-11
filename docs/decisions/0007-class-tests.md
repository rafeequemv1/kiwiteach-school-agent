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
- The printable paper is a page of its own (`/app/paper-tests/<school>/<test>/print`):
  school and test name, the questions without answers or tags, then the answer
  key and explanations on a new page. Printing uses the browser.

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

Layout options (columns, font size), OMR sheets and paper variants (printing
is its own piece of work), loading the old app's tests (they belong to old
accounts, not schools), and AI replacements. The old app's 4 reports were made
by staff while testing and are not loaded.
