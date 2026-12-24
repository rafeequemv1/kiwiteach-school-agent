# 0031: A home for students

Status: accepted, December 2026

## Context

Students who signed in landed on an empty "Online Tests" page meant for tests
their school sets. The past papers, full mocks and chapter tests were only on
the public site, and nobody could see their own results.

## Decision

- Students get Home, Mock tests, Past papers, Chapter tests, My results and
  Class tests (the old Online Tests). On a phone the first five are a bar at
  the bottom. Every page shows one exam at a time: the one they chose when they
  joined, or the one they pick in the switch.
- `GET /api/me/study` returns the person's own `test_attempts` and onboarding
  answers; `GET /api/me/study/:exam` lists the tests on offer. Both read only
  through `asUser`.
- Tests run on `/attend`, a page of the public site's build, because the exam
  screen lives there. It is not for search engines, needs sign-in, and returns
  to the dashboard page it was opened from.
- Scores in `test_attempts` come from the browser. They are fine for a person's
  own progress; do not use them for ranks, prizes or anything paid.
- Mock tests are shown as named series with a price tag. Paid series will be
  more of these, sold through `b2c_mock_tests.access_tier` and scored on the
  server, never from the public test lists.
