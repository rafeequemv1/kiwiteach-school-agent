# 0025 A separate model for the School Agent's tool loop

## Context

One model slot ('chat', decision 0021) ran both the streamed teaching
answers and the agent loop (decision 0015). The two jobs want different
things: teaching answers want a cheap model that streams well; the agent
wants a model that calls tools reliably, in several steps, without asking
questions back or writing calls as text. Workers AI now also offers
OpenAI's open-weight models (`@cf/openai/gpt-oss-120b`, `@cf/openai/gpt-oss-20b`),
which are strong at function calling but take OpenAI Responses-style input.

## Decision

**Three slots** (`AI_MODEL_SLOTS` in `packages/shared/src/platform-settings.ts`,
migration 0071):

- `chat` streams teaching answers (`ask.ts` when the router offers no tools).
  Default `@cf/meta/llama-4-scout-17b-16e-instruct`; env `AI_CHAT_MODEL`.
  Only models that stream here (`STREAM_MODELS`) may be chosen.
- `agent` runs the tool loop: `ask.ts` when `usesTools` is true, and the
  platform database assistant (labs; removed, decision 0026). Default `DEFAULT_AGENT_MODEL` in
  `ai/model.ts`; env `AI_AGENT_MODEL`. Only tool callers (`TOOL_MODELS`).
- `assist` (summaries, suggestions) is unchanged.

Each slot reports its own fallback in Admin → AI models. An operator's
earlier 'chat' choice now only governs the streamed answers.

**One catalog** (`MODELS` in `ai/model.ts`): price (Workers AI list price,
rounded up, micro-dollars per million tokens), whether it calls tools, and
its request shape (`chat` messages or `responses`).

| Model                           | In $/M | Out $/M | Tools | Request   |
| ------------------------------- | ------ | ------- | ----- | --------- |
| llama-4-scout-17b-16e-instruct  | 0.30   | 0.90    | yes   | chat      |
| openai/gpt-oss-120b             | 0.35   | 0.75    | yes   | responses |
| openai/gpt-oss-20b              | 0.20   | 0.30    | yes   | responses |
| llama-3.3-70b-instruct-fp8-fast | 0.30   | 2.30    | yes   | chat      |
| qwen3-30b-a3b-fp8               | 0.06   | 0.35    | yes   | chat      |
| mistral-small-3.1-24b-instruct  | 0.36   | 0.56    | yes   | chat      |

The gpt-oss prices were taken from Cloudflare's published Workers AI
prices ($0.35/$0.75 and $0.20/$0.30) and could not be re-checked from the
build container; check them on the model pages before relying on them.

**Request and reply shapes** (`ai/tool-calls.ts`, `ai/tool-text.ts`, pure functions): `stepBody()` builds chat messages + nested `function` tools,
or Responses input (`instructions`, `function_call` / `function_call_output`
items, flat tools, `reasoning.effort: low`, `max_output_tokens`). Assistant
turns now carry their structured `toolCalls` so the Responses history pairs
each result with its call. `parseStep()` reads Workers AI's native
`tool_calls`, OpenAI `choices`, Responses `output` items, and calls written as
text: Llama's Python-style and `<function=…>`, Qwen's `<tool_call>`, Mistral's
`[TOOL_CALLS]`, and gpt-oss Harmony tokens; it strips Qwen `<think>` and Harmony
analysis channels from answers. Covered by `test/ai-model-formats.test.ts`
with fixtures in each documented shape.

**Evals: removed.** A real-AI eval runner (`apps/api/evals`, `pnpm eval`)
was planned to choose the agent's default, but it was never run (the build
container's Cloudflare token lacked the Workers AI permission) and the owner
asked for model testing to be removed. The agent model stays on
`DEFAULT_AGENT_MODEL` (Llama 4 Scout, the model the agent already ran on)
unless an operator picks another tool caller in Admin → AI models, which
remains the way to choose the model for each feature.

## Consequences

- Teaching answers keep streaming from a cheap model while the agent can
  move to a stronger tool caller without raising the cost of every answer.
- A model with an unfamiliar reply shape needs a fixture test in
  `ai-model-formats.test.ts` before it joins the catalog.
- The Responses request shape is built from documentation and checked only by
  the fixture tests; an operator who picks a gpt-oss model should try a few
  agent questions in the chat first.
