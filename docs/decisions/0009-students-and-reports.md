# 0009 Students, classes and reports

## Context

The old app kept a student roster per school. Teachers want to set online
tests for a class and see each student's results over time. The roster data
was not in the Supabase export we moved to D1, so the new roster starts empty.

## Decision

- **Classes** (`school_classes`) belong to a school and carry a 10-character
  join code (the exam code alphabet). The guard treats `join_code` as a
  `secret` column: a read may find a class by its full code without being a
  member, never list classes.
- **The roster** (`school_students`) is separate from accounts. A teacher can
  add students by hand or paste up to 500 rows from a spreadsheet; roll numbers
  are unique per school, and a repeated roll number is skipped, not an error.
- **Joining.** A signed-in student enters a class code in Online Tests (the
  same box as test codes; `GET /api/codes/:code` says which it is). Joining adds
  them to the school as a `student` member and links their roster entry: their
  own if linked already, else one the teacher added with the same email, else
  a new one. `joiningSchool` in `lib/tenant.ts` is the only way to write to a
  school one is not yet in, and it is used only after the code is proven.
- **Assigning.** An online test can be set for classes (`exam_classes`). Its
  students see it under "Set for you" without the code; anyone with the code
  can still take it. Results show who in those classes has not started.
- **Reports** are read from what grading already writes: `exam_attempts` rows,
  plus a per-subject `breakdown` JSON column filled by the attempt Durable
  Object. A class report is one query for the roster and one for attempts (up
  to 60 tests); there are no report tables to keep in step.

## Consequences

- Reports cover online tests and self-practice. Paper tests have no marks to report yet.
- Students who never join have roster entries but no results; the student
  report says so and points at the join code.
- Removing a student from the roster does not remove their account, school
  membership or past attempts.

## Amendment: practice, syllabus exclusions, report card (December 2026)

- **Practice** (`practice_sessions`, migration 0028). Any member of a school
  can make a practice set from the banks the school may use: up to 10
  chapters, a difficulty, 5 to 50 questions, with the answer shown after each
  question or at the end. One row per set: written at start (question ids)
  and once at submit (answers and tallies); answers in between stay in the
  browser. Questions the student has not practised (in their last 200 sets)
  come first. Sets never include a question of one of the school's online
  exams that is still open or yet to open, so practice cannot leak an exam's
  key. 30 sets a day per student and school (429 `practice_limit`).
- **Syllabus exclusions** (`syllabus_exclusions`, migration 0029). Staff
  with `tests.write` leave a chapter, or one topic (`topic_tag`) of a chapter,
  out of question selection for the whole school or one class. Picking for
  class tests and practice applies them through `lib/syllabus.ts`
  (school-wide always; a class's when the test names the class, and for
  practice the student's roster class). Students are not offered chapters
  left out whole. Existing tests and exams are not changed.
- **Report card.** The student report adds the old report card's subject
  snapshot (tests, correct %, accuracy, trend, impression) and points to
  discuss per subject, computed in the browser from the graded attempts;
  every attempt with its number; practice totals; and a teacher's note for
  parents (`report_notes`, one per roster entry, editable by staff with
  `students.manage`, printed with the card).
