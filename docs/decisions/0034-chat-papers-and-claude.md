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
