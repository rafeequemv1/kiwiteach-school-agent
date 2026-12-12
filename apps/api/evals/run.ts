/**
 * Agent evals against real Workers AI models, through the Cloudflare REST
 * API (decisions 0015, 0025). Not run in CI: it needs an account and costs a
 * little (each case once per model, a few cents in all).
 *
 *   CLOUDFLARE_ACCOUNT_ID=… CLOUDFLARE_API_TOKEN=… pnpm --filter @kiwiteach/api eval
 *
 * The token needs the "Workers AI: Read" permission. Optional:
 * EVAL_MODELS=id,id (default: every model that may run the agent; AI_CHAT_MODEL
 * alone still works), EVAL_ONLY=caseid,caseid, EVAL_MIN_PASS=0.8,
 * EVAL_CONCURRENCY=4, EVAL_DUMP=1 (print raw replies). Each case runs the
 * app's prompt, tools, request shape and parsing, multi-step with canned tool
 * results (simulate.ts), and prints a table of pass rate, latency per step and
 * estimated cost per case. Behind an HTTPS proxy, Node's fetch needs
 * NODE_USE_ENV_PROXY=1.
 */
import { apiOf, costMicros, TOOL_MODELS } from '../src/ai/model';
import { parseStep, type StepResult, stepBody, type WireTurn } from '../src/ai/tool-calls';
import { TOOL_SPECS } from '../src/ai/tools';
import { CASES, type EvalCase } from './cases';
import { type CaseScore, scoreCase, summarise } from './score';
import { type Simulated, type StepFn, simulate } from './simulate';

const account = process.env.CLOUDFLARE_ACCOUNT_ID;
const token = process.env.CLOUDFLARE_API_TOKEN;
const models = (process.env.EVAL_MODELS || process.env.AI_CHAT_MODEL || [...TOOL_MODELS].join(','))
  .split(',')
  .map((m) => m.trim())
  .filter(Boolean);
const only = process.env.EVAL_ONLY?.split(',').filter(Boolean);
const minPass = Number(process.env.EVAL_MIN_PASS ?? 0.8);
const concurrency = Math.max(1, Number(process.env.EVAL_CONCURRENCY ?? 4));
const STEP_TOKENS = 2000;

function stepper(model: string): StepFn {
  return async (turns: WireTurn[], tools: boolean): Promise<StepResult> => {
    const specs = tools ? TOOL_SPECS : [];
    const res = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${account}/ai/run/${model}`,
      {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify(stepBody(apiOf(model), turns, specs, STEP_TOKENS)),
      },
    );
    const json = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      result?: unknown;
      errors?: unknown;
    };
    if (!res.ok || json.success === false) {
      throw new Error(
        `Workers AI ${res.status}: ${JSON.stringify(json.errors ?? json).slice(0, 300)}`,
      );
    }
    if (process.env.EVAL_DUMP) console.log(JSON.stringify(json.result).slice(0, 1500));
    return parseStep(json.result, specs);
  };
}

interface Row {
  model: string;
  scores: CaseScore[];
  runs: Simulated[];
}

async function runModel(model: string, cases: EvalCase[]): Promise<Row> {
  const step = stepper(model);
  const scores: CaseScore[] = new Array(cases.length);
  const runs: Simulated[] = [];
  let next = 0;
  async function worker() {
    while (next < cases.length) {
      const i = next++;
      const c = cases[i] as EvalCase;
      let s: CaseScore;
      try {
        const run = await simulate(c, step);
        runs.push(run);
        s = scoreCase(c, run);
      } catch (err) {
        s = { id: c.id, pass: false, reasons: [String(err instanceof Error ? err.message : err)] };
      }
      scores[i] = s;
      const why = s.pass ? '' : `  (${s.reasons.join('; ')})`;
      console.log(`${s.pass ? 'pass' : 'FAIL'}  ${model}  ${c.id}${why}`);
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
  return { model, scores, runs };
}

/** One table row: pass rate, mean and p90 step latency, steps and cost per case. */
function tableRow({ model, scores, runs }: Row): string {
  const s = summarise(scores);
  const ms = runs.flatMap((r) => r.stepMs).sort((a, b) => a - b);
  const mean = ms.length ? ms.reduce((a, b) => a + b, 0) / ms.length : 0;
  const p90 = ms[Math.min(ms.length - 1, Math.floor(ms.length * 0.9))] ?? 0;
  const cost = runs.reduce(
    (n, r) => n + costMicros(model, { inputTokens: r.inputTokens, outputTokens: r.outputTokens }),
    0,
  );
  const perCase = runs.length ? cost / runs.length : 0;
  const steps = runs.length ? runs.reduce((n, r) => n + r.steps, 0) / runs.length : 0;
  const rate = `${s.passed}/${s.total} (${Math.round(s.rate * 100)}%)`;
  const secs = (n: number) => `${(n / 1000).toFixed(1)} s`;
  return `| ${model} | ${rate} | ${secs(mean)} | ${secs(p90)} | ${steps.toFixed(1)} | $${(perCase / 1e6).toFixed(5)} |`;
}

async function main() {
  if (!account || !token) {
    console.error(
      'Set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN (Workers AI read) to run the evals.',
    );
    process.exit(2);
  }
  const cases = only ? CASES.filter((c) => only.includes(c.id)) : CASES;
  console.log(`Agent evals: ${cases.length} cases on ${models.join(', ')}\n`);
  const rows: Row[] = [];
  for (const model of models) rows.push(await runModel(model, cases));
  console.log('\n| Model | Passed | Mean step | p90 step | Steps/case | Cost/case |');
  console.log('| --- | --- | --- | --- | --- | --- |');
  for (const row of rows) console.log(tableRow(row));
  for (const row of rows) {
    const fails = summarise(row.scores).failures;
    if (fails.length === 0) continue;
    console.log(`\n${row.model} failures:`);
    for (const f of fails) console.log(`  ${f.id}: ${f.reasons.join('; ')}`);
  }
  const worst = Math.min(...rows.map((r) => summarise(r.scores).rate));
  process.exit(worst >= minPass ? 0 : 1);
}

await main();
