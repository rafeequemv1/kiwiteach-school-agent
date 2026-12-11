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

- Reports cover online tests only. Paper tests have no marks to report yet.
- Students who never join have roster entries but no results; the student
  report says so and points at the join code.
- Removing a student from the roster does not remove their account, school
  membership or past attempts.
