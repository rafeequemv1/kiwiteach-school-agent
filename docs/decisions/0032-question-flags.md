# 0032: One flag on every question

Date: 2026-12-24. Replaces the review workspace of 0006 and the teacher reports of 0007.

## Decision

- Every question shown in a test, a result or the bank has a small **Flag**
  button: a reason (out of syllabus, wrong question, choices, answer key,
  figure, explanation, something else) and an optional note.
- Anyone signed in can flag. One flag per person and question
  (`question_user_flags`, migration 0103); flagging again replaces it and
  opens it again.
- Operators read the flags in **Admin > Flags**, filter them by exam and
  reason, correct the question there, and mark it done.
- A flag changes nothing by itself: school tests no longer skip a question
  because one teacher reported it.
- The reviewers' queue, their reviews, approvals and pay, and the old teacher
  reports are gone from the app and the API. Their tables
  (`question_review_marks`, `reviewer_payouts`, `question_flags`) and the
  `reviewer` role stay, unused, so the data can be used later.
- A school's own questions are not in the question store, so they cannot be
  flagged to KiwiTeach.

## Student view

Operators can look at the app as a student does (account menu > Student view).
Only the screens change: the server still knows them as themselves, so the
results they see are their own.
