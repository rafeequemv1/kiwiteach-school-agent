/**
 * Agent evals against the real Workers AI model, through the Cloudflare REST
 * API (decision 0015). Not run in CI: it needs an account and costs a little.
 *
 *   CLOUDFLARE_ACCOUNT_ID=… CLOUDFLARE_API_TOKEN=… pnpm --filter @kiwiteach/api eval
 *
 * The token needs the "Workers AI: Read" permission. Optional: AI_CHAT_MODEL
 * (defaults to the app's model), EVAL_ONLY=id,id, EVAL_MIN_PASS=0.8.
 * Each case runs the same prompt, tools and parsing as the app's agent loop:
 * the first step should call the expected tool with the expected arguments;
 * with a canned tool result, the next step should answer well.
 */
import { istNow, usesTools } from '../src/ai/intent';
import { DEFAULT_MODEL } from '../src/ai/model';
import { buildTurns } from '../src/ai/prompt';
import {
  fenceResult,
  parseStep,
  type StepResult,
  toWorkersMessages,
  toWorkersTools,
  type WireTurn,
} from '../src/ai/tool-calls';
import { TOOL_SPECS } from '../src/ai/tools';
import { CASES, type EvalCase, formatOf } from './cases';
import { type CaseScore, scoreCase, summarise } from './score';

const account = process.env.CLOUDFLARE_ACCOUNT_ID;
const token = process.env.CLOUDFLARE_API_TOKEN;
const model = process.env.AI_CHAT_MODEL || DEFAULT_MODEL;
const only = process.env.EVAL_ONLY?.split(',').filter(Boolean);
const minPass = Number(process.env.EVAL_MIN_PASS ?? 0.8);

async function step(turns: WireTurn[], tools: boolean): Promise<StepResult> {
  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${account}/ai/run/${model}`,
    {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        messages: toWorkersMessages(turns),
        ...(tools && { tools: toWorkersTools(TOOL_SPECS) }),
        max_tokens: 2000,
        temperature: 0.2,
      }),
    },
  );
  const json = (await res.json()) as { success?: boolean; result?: unknown; errors?: unknown };
  if (!res.ok || json.success === false) {
    throw new Error(
      `Workers AI ${res.status}: ${JSON.stringify(json.errors ?? json).slice(0, 300)}`,
    );
  }
  return parseStep(json.result, tools ? TOOL_SPECS : []);
}

async function runCase(c: EvalCase): Promise<CaseScore> {
  const format = formatOf(c);
  const routed = usesTools(c.prompt, format);
  const turns: WireTurn[] = buildTurns([], c.prompt, null, undefined, format, {
    agentNow: routed ? istNow() : null,
  });
  if (c.before) {
    turns.push(
      {
        role: 'assistant',
        content: JSON.stringify([{ name: c.before.tool, arguments: c.before.args }]),
      },
      { role: 'tool', toolCallId: 'call_0', content: fenceResult(c.before.tool, c.before.result) },
    );
  }
  const first = await step(turns, routed);
  const call = first.toolCalls[0];
  let second: StepResult | undefined;
  if (c.fixture !== undefined && call && c.tool?.includes(call.name as never)) {
    second = await step(
      [
        ...turns,
        {
          role: 'assistant',
          content: JSON.stringify([{ name: call.name, arguments: call.arguments }]),
        },
        { role: 'tool', toolCallId: call.id, content: fenceResult(call.name, c.fixture) },
      ],
      true,
    );
  }
  return scoreCase(c, { first, ...(second && { second }) });
}

async function main() {
  if (!account || !token) {
    console.error(
      'Set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN (Workers AI read) to run the evals.',
    );
    process.exit(2);
  }
  const cases = only ? CASES.filter((c) => only.includes(c.id)) : CASES;
  console.log(`Agent evals: ${cases.length} cases on ${model}\n`);
  const scores: CaseScore[] = [];
  for (const c of cases) {
    let score: CaseScore;
    try {
      score = await runCase(c);
    } catch (err) {
      score = {
        id: c.id,
        pass: false,
        reasons: [String(err instanceof Error ? err.message : err)],
      };
    }
    scores.push(score);
    console.log(
      `${score.pass ? 'pass' : 'FAIL'}  ${c.id}${score.pass ? '' : `  (${score.reasons.join('; ')})`}`,
    );
  }
  const s = summarise(scores);
  console.log(`\n${s.passed}/${s.total} passed (${Math.round(s.rate * 100)}%)`);
  process.exit(s.rate >= minPass ? 0 : 1);
}

await main();
