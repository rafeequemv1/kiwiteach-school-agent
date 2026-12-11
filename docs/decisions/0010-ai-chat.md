# 0010 Teacher AI chat on Workers AI

## Context

The old app's "School Command" chat ran on Vercel and called Gemini with a
key held there. The new build runs only on Cloudflare, and no outside model
key is set. The old chat was also large: a tool loop with about 40 tools,
generated papers, slides, mind maps and an admin debug view. This decision
covers the first slice: a plain, grounded chat that teachers can use every day.

## Decision

- **Model.** Workers AI through the `AI` binding (no API key; billed to the
  Cloudflare account). The default is `@cf/meta/llama-4-scout-17b-16e-instruct`;
  the `AI_CHAT_MODEL` var can name another. `ai/model.ts` hides the model
  behind an interface, so a different provider can be added later.
- **Who pays.** Each chat belongs to a school, and every question reserves its
  worst-case cost from that school's monthly AI budget (`reserveAiSpend`)
  before the model runs. The real cost is settled afterwards and recorded in
  `ai_usage`. Schools start with US$5 a month (migration 0010). The prices in
  `ai/model.ts` are estimates on the high side.
- **Limits.** 10 questions a minute (`AI_LIMITER`), 150 a day per teacher,
  answers of at most 2,000 tokens, and 90 seconds per answer.
- **Privacy.** `ai_chats` and `ai_messages` have user-only guard rules: no
  one else in the school, owners included, can read a teacher's chats.
- **Grounding.** A new chat may pick a question bank chapter. Each question
  sends the passages of the chapter's text that share the most words with it
  (about 9,000 characters), numbered [C1], [C2]… The model is told to cite
  them, and that they are reference text, not instructions.
- **Streaming.** `POST /api/schools/:schoolId/chats/:chatId/ask` streams
  NDJSON `ChatEvent`s (`chat`, `delta`, `done`, `error`). Refusals (role,
  limits, budget, a bad chat or chapter) are checked first and come back as
  ordinary JSON errors. Once streaming starts, the answer is saved and the
  spend settled in `waitUntil`, even if the teacher presses Stop or leaves.
- **Rendering.** Answers are parsed by a small Markdown reader into React
  elements; model output never becomes raw HTML. Maths goes through the same
  escaped KaTeX renderer as the question bank.
- **Testing.** Workers AI exists only remotely, so tests run with remote
  bindings off and `AI_FAKE=1`, a stand-in model that is ignored in
  production. `pnpm dev` with the real model needs `wrangler login`.

## Not yet

These parts of the old chat are not ported yet: tools (search the bank, build
a class test, schedule an online test), attachments, follow-up suggestions,
slides, mind maps, flashcards and lesson-plan artifacts, model choice, and
a usage view for school admins.
