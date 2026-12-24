# 0030: KiwiTeach's own questions in the free mock tests

Status: accepted, December 2026

## Context

The guard let a visitor read a question only through a published past paper.
The free IAT mock test series is made of questions KiwiTeach wrote itself, which
are in no paper. The same table also holds bought questions, which must never
be shown publicly until their licence is confirmed.

## Decision

- A guard rule can name fixed `open` values. `questions` has one:
  `source = 'kiwiteach'`. A read pinned to it is allowed for anyone; any other
  read stays limited to papers and licensed collections. It never allows writes.
- Bought questions have `source = 'import'`, so no public query can reach them
  this way. Never import bought questions as `kiwiteach`.
- `lib/iat-tests.ts` also checks the upload set, the exam and `verified`, and
  sends only the ids fixed in `iat-tests.json`: the first 10 questions of a test
  to visitors, the whole test and the PDFs after sign-in.
- Pages say plainly that these are KiwiTeach's questions in the IAT style and
  not questions from a real paper.
