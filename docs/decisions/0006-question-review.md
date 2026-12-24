# 0006: Question reviewers are platform staff, not school members

> The review workspace was replaced by one flag on every question: see 0032.

Status: accepted, December 2026

## Context

The old app paid reviewers to check bank questions one at a time: flag
problems, add quick notes, rate quality from 1 to 5, and set a difficulty.
Reviewers earned ₹500 for every 300 reviews. 4,120 reviews by 5 reviewers
were in `question_bank_review_marks` when the data was exported. Reviewers
work on the whole bank, including collections no school has been given, so
they do not fit the per-school model of decision 0005.

## Decision

- Reviewing uses platform roles in `platform_roles` (migration 0005):
  `reviewer` and `operator` (KiwiTeach staff). They belong to a person, not a
  school. Operators grant them with `scripts/platform-role.mjs`; the API never
  writes them.
- The request's tenant scope carries the user's platform roles
  (`asPlatform()` in `apps/api/src/lib/tenant.ts`). Guard rules name which
  roles may read or write a table beyond its usual pins (`platformRead`,
  `platformWrite` in `packages/db/src/guard-rules.ts`). Staff read every
  bank collection; school users still see only their own.
- One review per question (`question_review_marks.question_id` is unique).
  A rating, a difficulty and at least 5 seconds of active time (counted only
  while the tab is visible) are required. The reviewer's difficulty replaces
  the question's.
- Reviewers see and edit only their own reviews, and may correct the text,
  options, answer and explanation of questions they reviewed.
- The old reviews are loaded with `scripts/supabase-export/load-review-marks.mjs`,
  which matches reviewers by email and gives them the reviewer role. The
  generated SQL holds emails, so it is written next to the export, never
  committed.

## Operators (added with migration 0006)

- Operators see every review, filtered by status, reviewer and "problems
  only", and approve, dismiss or reopen it. They may correct any bank
  question; the review stays as the reviewer left it.
- Pay follows the old app: every review earns ₹500 / 300, rounded down on
  the total (so 1 review earns ₹1). Approval does not change pay. Operators
  record payments in `reviewer_payouts` after sending the money (amount, the
  day it was sent, a note, and an explicit confirmation); what is due is
  earned minus recorded. Reviewers see earned, paid and due.
- Operators see reviewers' names and emails (the `users` guard rule allows
  operators to read them).

## Not yet

Out-of-syllabus reports from teachers, deleting bad questions, and a
reviewer report (old "report" view) come next.
