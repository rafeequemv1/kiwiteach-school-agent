# 0005: The question bank is licensed per school

Status: accepted, December 2026. `question_bank_neet` was replaced by the
shared question store and dropped in migration 0097 (decision 0028); the
rules here now apply to `questions`.

## Context

The old app kept every bank question in one table, `question_bank_neet`,
grouped into collections (its "knowledge bases"). A collection marked
`is_catalog` was open to every teacher; any other one (the 7,168-question
NEET set among them) was visible only to accounts that had been given it,
through `user_knowledge_base_access` and `business_knowledge_base_access`.
Those grants named old Supabase accounts and businesses, which do not exist
in the new build, so they were not moved.

## Decision

- A school uses a collection when it is a catalog collection, or when it has
  a row in `question_bank_grants`. The view `school_question_banks` is the
  union of the two, per school (migration 0004).
- Operators grant and revoke with `scripts/grant-question-bank.mjs`. The API
  never writes grants or questions: the tenant guard treats the question bank
  tables as read-only.
- The guard proves every read: a question is reachable only through its
  chapter, its collection, and `school_question_banks` pinned to the request's
  school (pins may now chain through several joins).
- Staff (owner, admin, teacher) read the bank: permission `questions.read`.
- Question text keeps the old app's LaTeX shorthand. Its renderer moved,
  unchanged, from the site to `packages/questions`, used by the site and the
  app. 13,979 real texts render identically before and after the move.
  KaTeX's `trust` is now off: no question used `\href`, `\url`,
  `\includegraphics` or `\html*`, and with it on a question could carry a
  `javascript:` link. KaTeX sizes with inline style attributes, so the app's
  CSP allows `style-src-attr 'unsafe-inline'` (attributes only; style
  elements and scripts stay `'self'`).

## Not yet

The reviewer workflow (marks, timer, payouts), admin editing and deleting,
and the teacher's question picker in Class Tests come next. 1,668 questions
point at chapters that no longer exist; nobody can reach them until they are
reattached.
