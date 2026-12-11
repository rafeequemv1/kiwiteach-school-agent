/**
 * Starts the real Worker (wrangler dev, workerd, a local D1 database) on a free
 * port, for the spike and the browser smoke test.
 */
import { execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:net';

export function wrangler(args: string[], dir: string) {
  execFileSync('pnpm', ['exec', 'wrangler', ...args, '--persist-to', dir], {
    env: { ...process.env, WRANGLER_SEND_METRICS: 'false' },
    stdio: ['ignore', 'pipe', 'pipe'],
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

export async function startWorker(dir: string, vars: Record<string, string> = {}) {
  const port = await freePort();
  const child = spawn(
    'pnpm',
    [
      'exec',
      'wrangler',
      'dev',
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
  child.kill();
  throw new Error(`wrangler did not start:\n${output}`);
}
