# 0034: Whole exam papers in the chat, a new default model, and Claude

Date: 2026-12-25. Replaces the default model of 0025.

## Whole papers

`create_class_test` takes `exam` (NEET, JEE Main, JEE Advanced, IISER) instead
of chapters. The server picks the questions by the exam's pattern
(`lib/exam-paper.ts`), spread over the chapters, unused ones first: 180, 75, 48
and 60 questions. The model used to list chapters and stop at 20 questions, or
write a paper from its own head and call it 180.

`list_chapters` understands exam names and says what the whole bank holds when
the list is cut. A tool call written as text is never shown; the loop asks for
the call once, and does the same when the model writes questions of its own
while the bank was not tried (`ai/nudges.ts`).

Since 26 December 2026:

- Exam questions come from the question bank only. The assistant never writes
  its own; when it does anyway, the loop asks it to use the bank instead.
  Written papers, and questions copied from a teacher's own file, are not
  exam questions from its head and stay.
- `create_class_test` is made as soon as it is asked for, without a press on
  Approve: it only adds a paper. Every other change still waits. The Paper tab
  opens at once, shows the paper being filled, and keeps the chat's last paper
  loaded, also after a reload and after the chat edits it.
- The panel edits the paper in place, as the old preview did: on each question
  move, replace (difficulty, style, same topic), figure size, flag and delete;
  above it undo, redo, add by hand, find and the View menu. They use the same
  routes as the test's own page. `PaperLayout` gained `showChoices` and
  `figureSizes`; older layouts read with the defaults.

## Fresh questions only

A switch in the message box, on by default and kept in the browser, sends
`freshOnly` with each question. New papers and edits from the chat then pick
only questions the school never used; when too few are left the paper is
shorter and its card says by how many. The switch is the teacher's: `propose`
sets it in the signed arguments, so the model cannot. Outside apps (MCP) and the
test builder still put unused questions first.

What was used is read from `question_usage` (question, kind, test or exam id,
time). Name, classes, bank and maker are looked up from the test, so they stay
right when it is renamed; a deleted test keeps its uses without a name.
`GET question-bank/used` feeds the Overview panel and
`GET question-bank/questions/:id/uses` the "Used N×" badge. A question swapped
or taken out of a class test is fresh again; printed sets and online exams keep
their own uses.

## Default model

Compared with the real prompt and tools on 25 December 2026. First round, eight
requests each: Llama 4 Scout (the old default) timed out or failed on half;
Gemma 4 26B and Inkling 2 Small looped or wrote calls as text; Qwen3.8 27B was
right but slow and dearest. Second round, nine tasks twice each:

| Model               | Right | Median time | Cost per answer |
| ------------------- | ----- | ----------- | --------------- |
| DeepSeek V4.1 Flash | 18/18 | 6.4 s       | $0.0057         |
| GPT-OSS 120B        | 16/18 | 6.8 s       | $0.0047         |
| GLM 4.7 Flash       | 15/18 | 8.3 s       | $0.0013         |

DeepSeek V4.1 Flash is the default. Cloudflare retires dated models, so when
one is gone GLM 4.7 Flash answers instead and an error is logged. Photos are
still read by Llama 4 Scout, which sees images.

## Claude

- `ai/claude.ts` calls Claude through Anthropic's SDK with the Worker secret
  `ANTHROPIC_API_KEY`. The key is only ever typed into Cloudflare.
- Haiku 5.5, Sonnet 5.6 and Opus 5.6 are always listed in Admin > AI models,
  but cannot be chosen until the secret exists. Without it a job set to Claude
  runs on the default model.
- Claude's thinking counts as output, so each step reserves 4,000 tokens more,
  and its prompt cache is priced in `costMicros`.
- Teachers see the name of the model in use beside the message box.
