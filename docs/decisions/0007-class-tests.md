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

## Not yet

Topic-level picking, manual question choice, layout options (columns, font
size), OMR sheets, paper variants, online exams from a test, and loading the
old app's tests (they belong to old accounts, not schools). The old app's 4
reports were made by staff while testing and are not loaded.
