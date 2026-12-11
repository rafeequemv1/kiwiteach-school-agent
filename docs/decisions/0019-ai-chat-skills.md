# 0019 Flash cards, lesson plans, descriptive papers and the calendar in the AI chat

## Context

The old School Agent had seven skills: mcq, presentation, mindmap,
flashcards, lessonplan, descriptive and calendar. The new chat had class
tests (tools, 0015), slides and mind maps (formats, 0014). The other four
were missing. In the old app flash cards, lesson plans and descriptive papers
were separate AI calls that returned JSON "artifacts"; the calendar was a
pane plus the `tests.*` schedule tools.

## Decision

**Three more drawn formats, like slides and mind maps (0014).** `format` in
the ask body now takes `flashcards`, `lessonplan` and `descriptive`
(`ANSWER_FORMATS` in `packages/shared/src/ai-formats.ts`). The prompt
(`apps/api/src/ai/skill-formats.ts`, prompt version `chat-5`) asks for one
fenced block in a simple line format that small models write reliably:

- `flashcards`: `# title`, then `Q:` / `A:` / optional `Hint:` per card.
- `lessonplan`: `# title`, a `Class: … | Subject: … | Duration: 40 min`
  line, and `## Objectives / Materials / Activities / Assessment / Homework`;
  activities are `- 5 min | Warm-up | what happens`.
- `descriptive`: `# title`, the details line, `## Section …` headings, and
  `1. [2] question` with an `Answer:` line of marking points.

The readers (`apps/web/src/features/ai-chat/made/parse-skills.ts`) are
lenient: they also take the old app's JSON shapes, `term | definition` lists,
"Warm-up (5 min): …", "(3 marks)" and numbered marking points. They are
capped (60 cards, 12 activities, 60 questions).

**One call, no artifact table.** The old app made a second model call per
artifact and stored previews. Here the block is part of the answer, so it is
streamed, counted once against the budget, and saved with the chat message
like slides and mind maps: reopening the chat draws the same deck, plan or
paper. "Save" is a file: CSV for cards (as the old pane), the block as text
for plans and papers, and Print, where "Save as PDF" gives the PDF.

**Right panel.** Tabs: Paper, Slides, Mindmap, Cards, Lesson, Written,
Calendar, with the old skill icons. A made block shows as a card in the
answer that opens its tab; a new one opens by itself on wide screens. The
deck is the old FlashcardsPane (tap or Space to turn, swipe or arrows to
move). The lesson plan has a timed table. The descriptive paper uses the
printed paper's header and `paper.css` (marks against each question, ruled
answer space in print, the marking scheme on its own page if chosen).

**Printing under the CSP.** The old app opened a window with an inline
`<style>`; this app allows no `<style>` tags. The printable copy is a portal
on `<body>`, styled by `made/made.css`; `body.made-printing` hides everything
else while the browser prints (`made/print.tsx`).

**Calendar.** The `calendar` format always goes through the agent loop
(`usesTools` in `ai/intent.ts`) with a short prompt about the calendar tools.

- `exam_calendar` now lists class tests with a `scheduled_on` day in the
  window as well as online exams.
- New write tool `schedule_class_test` (test, day as `YYYY-MM-DD`, "today" or
  "tomorrow" in Indian time, optional classes) proposes an approval card like
  the other write tools (HMAC token, one use, 404 / 403 / 400 / 410 / 409 as
  in 0015). Approving runs `scheduleClassTest` (`lib/class-test-schedule.ts`):
  status `scheduled`, the day, and the classes through the class-test
  workflow's `checkClasses` / `setClassRows`. A past day or another school's
  test is refused when proposing. Migration 0043 rebuilds
  `ai_tool_approvals` so its check allows the new tool.
- An answer that read the calendar gets a Calendar card and opens the
  Calendar tab: a month grid (as the old AgentCalendarPane) of class tests on
  their day and online exams on the day they open, from the existing list
  routes. Dragging a class test to another day reschedules it through the
  test PATCH route, as the old pane did.

**Intent in Auto** (`askedFormat`, shared by the app and the evals): mind map,
flash/revision/study cards, slides/PPT/deck, lesson/teaching plan,
descriptive/subjective/short or long answer/written test, then
calendar/schedule. `@flashcards`, `@lessonplan`, `@descriptive`, `@calendar`
typed in full pick the skill, and the + menu lists them as Flash Cards,
Lesson Plan, Descriptive Paper and Calendar (the old names).

**Testing.** The fake model writes a fixed block for each format
(`ai/fake-blocks.ts`); "schedule … test" lists tests and proposes a date,
"calendar" (or the calendar format) reads the calendar. Evals add eight
cases; a case can name a `format` and check a fenced block's item count.

## Not ported

- Flash cards as a separate saved list (the old `flashcards.save`); the chat
  is where they are kept.
- Unscheduling from the chat (the class test's own page can clear the date),
  and dragging online exams on the calendar (their window is set when
  publishing).
- Tables and ASCII flowcharts inside descriptive questions (the old
  `formatDescriptiveStemLocal`): Markdown tables are not drawn inside a
  question yet.
