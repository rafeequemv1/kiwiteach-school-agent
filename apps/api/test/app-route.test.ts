import { exports } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import wranglerText from '../wrangler.jsonc?raw';
import { TEST_ORIGIN } from './constants';
import { call } from './support';

/** Plain /app (no trailing slash) reaches the Worker like /app/<section> does. */

function runWorkerFirst(): string[] {
  // wrangler.jsonc has only whole-line comments.
  const json = wranglerText
    .split('\n')
    .filter((line) => !line.trim().startsWith('//'))
    .join('\n');
  const config = JSON.parse(json) as { assets: { run_worker_first: string[] } };
  return config.assets.run_worker_first;
}

describe('the IAT mock test pages', () => {
  it('are routed to the Worker, or they would be missing files', () => {
    expect(runWorkerFirst()).toContain('/iiser/mock-test/*');
  });
});

describe('/app without a trailing slash', () => {
  it('is routed to the Worker, not straight to the static files', () => {
    const routes = runWorkerFirst();
    expect(routes).toContain('/app');
    expect(routes).toContain('/app/*');
  });

  it('moves from workers.dev to the main address', async () => {
    const res = await exports.default.fetch(
      new Request('https://kiwiteach.example.workers.dev/app?x=1', { redirect: 'manual' }),
    );
    expect(res.status).toBe(301);
    expect(res.headers.get('location')).toBe(`${TEST_ORIGIN}/app?x=1`);
  });

  it('is answered by the app route on the main address', async () => {
    const res = await call('/app');
    expect(res.status).not.toBe(301);
    expect(res.headers.get('content-type') ?? '').not.toContain('application/json');
  });
});
