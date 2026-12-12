# 0008: Online exams, one Durable Object per attempt

Status: accepted, December 2026

## Context

Schools want to run online tests for whole classes, often many classes and
schools at the same hour (a weekly NEET mock at 10:00 across a city). The old
app kept attempts in Postgres and graded in the browser, then on the server
after a key leak was fixed. It had no limit on autosave traffic, and a student
who closed the tab before the end lost their attempt.

Online exams here must:

- serve hundreds or thousands of students at once, across many exams, without
  one shared hotspot;
- never send the answer key to a student before their result is released;
- keep the time on the server, so a device clock cannot extend a test;
- record a result even if the student closes the browser;
- reach students who are not yet members of the school (the Students section
  comes later).

## Decision

- **Publishing.** A teacher publishes a class test as an online exam
  (`online_exams`, school-owned, permission `tests.write`): the window it is
  open, time allowed, marking (+4/−1 by default), whether each student gets
  their own question order, and when results show (on submit, or after the
  window closes). Questions without an answer are left out. The exam keeps its
  own copy: the paper (no answers) and the key go to R2 under
  `online-exams/<id>/`, a prefix never served publicly. Later edits to the
  class test do not change a published exam.
- **Joining.** Each exam has a random 10-character code (31 letters and digits
  with no look-alikes, about 49 bits). A student signs in and enters the code
  or opens the link. The tenant guard gains a `secret` pin for this: a read
  that pins `online_exams.code` to a full code may see that one exam, with no
  school membership. Secret pins never allow writes. The rate limiter (300
  requests a minute per user) makes guessing a code hopeless.
- **Attempts.** Each attempt is its own Durable Object (`ExamAttempt`, named
  `${examId}:${userId}`, SQLite-backed). It holds the deadline, the question
  order and the saved answers. Autosaves and the submit go straight to it and
  never touch D1, so attempts scale out across machines with nothing shared.
  It grades on the server, using the key from R2.
- **Deadline.** The deadline is the earlier of start + time allowed and the
  closing time. Saves are accepted up to 30 s after it, for slow networks.
  An alarm then grades whatever was saved. Alarms are spread over 60 s, so a
  whole hall timing out together does not hit D1 at once. If recording the
  result fails, it retries.
- **D1 load.** D1 sees one row per attempt: an insert at start (so teachers
  see who is writing), and one update when graded. The Durable Object writes
  that update as the student, through the tenant guard (`asUserId` in
  `lib/tenant.ts`). Teachers read attempts through their school's exams
  (`via`), and students read only their own (`user` pin). Object storage is
  cleared 30 days after the result is recorded.
- **Browser.** Answers are written to localStorage on every change and sent a
  moment later; failed saves retry with backoff and resume when back online.
  The timer counts against the server's clock. At zero the browser submits;
  if that fails, the alarm submits anyway.

## Consequences

- A local run of `pnpm --filter @kiwiteach/api exam-load` (5 exams × 100
  students starting together, 10 autosaves each, 6,010 requests through a
  single `wrangler dev`) completed with every request 200, every score equal to
  the student's last saved answers, and every teacher seeing all their
  students. That single local process is the bottleneck there; in production
  each attempt runs in its own object.
- The load test also exposed a bug in class tests: D1 allows only 100 bound
  values in one statement, so creating a test of more than 25 questions failed,
  and replacing a question in a test of about 95 or more failed too. Inserts
  are now chunked and exclusions use a subquery, with a regression test.
- The paper is read from R2 once per start or resume. Workers on a custom
  domain could add the Cache API in front; not needed yet.
- Changing an exam's window after publishing and per-option shuffling came
  later (amendment at the end). (Assigning to classes came with 0009; retakes and integrity
  signals with the amendment below.)

## Amendment: who may sit an exam, and when the key shows (December 2026)

- **Assigned students only.** Knowing the code is no longer enough to start.
  When an exam is set for classes (`exam_classes`), a student must be on the
  roster (`school_students`) of one of them; when it is set for none, they
  must be a student member of the exam's school. Staff of the school may
  always start it, as a preview. Anyone else gets 403 `exam_not_assigned`.
  Students who are not yet members join a class with its code first. An
  attempt already started can always be resumed.
- **The key waits for the close.** With results "on submit" a student sees
  their score at once, but right answers and explanations come back (as
  `correctIndex` and `explanation`, otherwise null) only from the close plus
  the 30 s save grace (`answersAt`), so no one who finished early can pass
  answers to someone still writing.
- **Deleting** an exam throws away every result: it needs `members.manage`
  (owners and admins), is refused with 409 `exam_running` from opening until
  the grace after closing, and is written to `audit_log`.
- **Start order.** The attempt object begins before the D1 row is written, so
  a start that fails half way leaves nothing a retry cannot finish; a row whose
  object never began is begun again with the recorded deadline.

## Amendment: retakes and integrity (December 2026, migration 0027)

- **Retakes.** A teacher may allow up to 10 attempts (`max_attempts`, default
  1: one official attempt). Each attempt is its own row, keyed
  `(exam_id, user_id, attempt_no)`, and its own Durable Object. Attempt 1 keeps
  the name `${examId}:${userId}`; retake n is `${examId}:${userId}:${n}`. The
  migration rebuilt `exam_attempts` with the new key and copied every row as
  attempt 1, so attempts started before it still resolve to their objects.
- A retake (`POST /api/online-tests/:code/retake` with `attemptNo`) is allowed
  only while the window is open, once the previous attempt is handed in (the
  object knows before D1 does), within the limit, and after the same
  assignment check as a first start. Asking twice for the same number returns
  the same attempt. Autosave and submit name the attempt; without it they go
  to attempt 1.
- **Results.** Students see every attempt and review each one; the key still
  waits for the close. Teachers see one row per student: the latest attempt,
  the best score, and earlier attempts. Started and finished counts are of
  students, not attempts. Reports count each exam's best attempt.
- **Integrity.** An exam may require fullscreen (`require_fullscreen`; phones
  and browsers without the API skip it). The browser counts leaving
  fullscreen, switching tab or window (a hidden page and the window blur that
  comes with it are one switch), and copy, cut or paste (blocked). The
  counters ride along with autosaves to the attempt object, which keeps the
  highest value of each, so there are still no D1 writes while the exam runs;
  the totals reach D1 with the result. With `violation_limit` set, the object
  hands the attempt in (`submitted_by = 'integrity'`) on the save that reaches
  it, and the browser follows. These are signals for a teacher, not proof:
  a determined student can block them.

## Amendment: window edits, option shuffling, folders and copies (December 2026)

- **Window edits in the app.** `PATCH /api/schools/:id/online-exams/:examId`
  sets opens, closes and (optionally) the duration, through the same
  `rescheduleExam` as the AI chat's reschedule tool: only before the exam
  opens and before anyone started it (409 `exam_started`), and the window
  must fit the duration. The exam page and the explorer's menu offer it.
- **Option shuffling** (`shuffle_options`, migration 0077). Each attempt's
  option order is a Fisher-Yates shuffle seeded by HMAC(AUTH_SECRET, exam,
  student, attempt) and the question id (`exams/option-order.ts`), stored
  in the attempt object when it begins. The student sees and answers in
  their order; saves are mapped back to the published order in the object,
  so the key, grading and teachers' results never change. Option pictures
  move with their options. The review recomputes the same order.
- **Folders and copies.** Online exams are filed in the class test folders
  (`folder_id`, migration 0077; deleting a folder moves them to the top).
  Duplicate copies the paper, key, marking, rules and classes under a new
  code, name and window, with no attempts.
