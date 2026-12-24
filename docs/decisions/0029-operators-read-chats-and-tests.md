# 0029: Operators can read AI chats and test history

Status: accepted, December 2026

## Context

AI chats were private to the person who started them: the guard refused
everyone else, operators included. Tests taken on the public site (past
papers, full mocks, chapter tests) ran in the browser and left no record. The
owner wants to see both in the admin: which tests are taken, by whom, and what
people ask the AI.

## Decision

- `ai_chats` and `ai_messages` get `platformRead: ['operator']`. Operators read
  them in Admin > Users > AI chats; they cannot change them. Schools' owners
  and colleagues still cannot read each other's chats. Reviewers cannot either.
- `test_attempts` (migration 0102) keeps a row per test a signed-in person
  opens, filled in when they submit. The site reports its own score, which is
  fine for a usage history; do not use it for ranks or prizes.
- A chat its owner deletes is gone for operators too.
- The privacy policy says that chats and test results are kept and who may read
  them.
