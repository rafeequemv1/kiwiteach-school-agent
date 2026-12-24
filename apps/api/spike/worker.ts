/**
 * Starts the real Worker (wrangler dev, workerd, a local D1 database) on a free
 * port, for the spike and the browser smoke test.
 */
import { type ChildProcess, execFileSync, spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';

/** Run by node itself, so it also works on Windows (where pnpm is a .cmd file). */
const WRANGLER = 'node_modules/wrangler/bin/wrangler.js';

export function wrangler(args: string[], dir: string) {
  execFileSync(process.execPath, [WRANGLER, ...args, '--persist-to', dir], {
    env: { ...process.env, WRANGLER_SEND_METRICS: 'false' },
    stdio: ['ignore', 'pipe', 'pipe'],
    maxBuffer: 64 * 1024 * 1024,
  });
}

async function freePort(): Promise<number> {
  const server = createServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  server.close();
  if (address === null || typeof address === 'string') throw new Error('no port');
  return address.port;
}

/**
 * A copy of wrangler.jsonc with higher per-user request and AI limits, for the
 * smoke test: one signed-in user clicks through every feature in a few minutes.
 * Production keeps the limit in wrangler.jsonc.
 */
function relaxedConfig(userLimit: number): string {
  const source = readFileSync('wrangler.jsonc', 'utf8');
  const relaxed = source.replace(/("RATE_LIMITER",[\s\S]*?"limit":\s*)\d+/, `$1${userLimit}`);
  if (relaxed === source) throw new Error('RATE_LIMITER limit not found in wrangler.jsonc');
  // The smoke test asks the AI chat more than 10 questions a minute as one user.
  const ai = relaxed.replace(/("AI_LIMITER",[\s\S]*?"limit":\s*)\d+/, '$1100');
  if (ai === relaxed) throw new Error('AI_LIMITER limit not found in wrangler.jsonc');
  writeFileSync('wrangler.smoke.jsonc', ai);
  return 'wrangler.smoke.jsonc';
}

/** Stops the Worker with the processes it started, which Windows leaves running. */
export function stopWorker(child: ChildProcess) {
  if (process.platform === 'win32' && child.pid) {
    spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  } else child.kill();
}

export async function startWorker(
  dir: string,
  vars: Record<string, string> = {},
  options: { userLimit?: number } = {},
) {
  const port = await freePort();
  const config = options.userLimit ? ['--config', relaxedConfig(options.userLimit)] : [];
  const child = spawn(
    process.execPath,
    [
      WRANGLER,
      'dev',
      ...config,
      '--ip=127.0.0.1',
      `--port=${port}`,
      '--inspector-port=0',
      '--show-interactive-dev-session=false',
      // Remote bindings off: Workers AI is replaced by the fake model below.
      '--local',
      '--persist-to',
      dir,
      '--var',
      'APP_ENV:test',
      `APP_URL:${vars.APP_URL ?? `http://127.0.0.1:${port}`}`,
      `AUTH_SECRET:${randomBytes(32).toString('hex')}`,
      'AI_FAKE:1',
      // The one sender the binding allows, whatever .dev.vars says.
      'EMAIL_FROM:login@kiwiteach.com',
      ...Object.entries(vars)
        .filter(([name]) => name !== 'APP_URL')
        .map(([name, value]) => `${name}:${value}`),
    ],
    {
      env: {
        ...process.env,
        WRANGLER_SEND_METRICS: 'false',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );
  let output = '';
  const logs = () => output;
  child.stdout?.on('data', (d) => {
    output += d;
  });
  child.stderr?.on('data', (d) => {
    output += d;
  });
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 120; i++) {
    if (child.exitCode !== null) throw new Error(`wrangler exited:\n${output}`);
    try {
      if ((await fetch(`${base}/api/health`)).ok) return { base, child, logs };
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  stopWorker(child);
  throw new Error(`wrangler did not start:\n${output}`);
}
