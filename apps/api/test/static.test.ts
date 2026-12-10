import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import { call } from './support';

beforeAll(async () => {
  await env.FILES.put('question-images/q1/fig.png', new Uint8Array([137, 80, 78, 71]), {
    httpMetadata: { contentType: 'image/png' },
  });
  await env.FILES.put('study-materials/private.pdf', 'secret', {
    httpMetadata: { contentType: 'application/pdf' },
  });
});

describe('moved files', () => {
  it('serves files from buckets that were public, with caching and no scripts', async () => {
    const res = await call('/files/question-images/q1/fig.png');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('image/png');
    expect(res.headers.get('cache-control')).toContain('max-age=86400');
    expect(res.headers.get('content-security-policy')).toContain('sandbox');
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(new Uint8Array([137, 80, 78, 71]));
    const again = await call('/files/question-images/q1/fig.png', {
      headers: { 'if-none-match': res.headers.get('etag') ?? '' },
    });
    expect(again.status).toBe(304);
  });

  it('never serves private buckets, missing files or path tricks', async () => {
    for (const path of [
      '/files/study-materials/private.pdf',
      '/files/question-images/q1/missing.png',
      '/files/question-images/..%2Fstudy-materials/private.pdf',
    ]) {
      expect((await call(path)).status, path).toBe(404);
    }
  });
});

describe('old app addresses', () => {
  it('sends /dashboard/<section> to the same section under /app', async () => {
    const cases: [string, string][] = [
      ['/dashboard', '/app'],
      ['/dashboard/paper-tests', '/app/paper-tests'],
      ['/dashboard/mock-tests?x=1', '/app/mock-tests?x=1'],
    ];
    for (const [from, to] of cases) {
      const res = await call(from);
      expect(res.status, from).toBe(301);
      const location = new URL(res.headers.get('location') ?? '', 'https://example.com');
      expect(location.pathname + location.search, from).toBe(to);
    }
  });
});
