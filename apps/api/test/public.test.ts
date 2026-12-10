import { describe, expect, it } from 'vitest';
import { call, type ErrorJson, seed, sessionFor } from './support';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

describe('public surface', () => {
  it('answers health checks without sign-in', async () => {
    const res = await call('/api/health');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
    expect(res.headers.get('x-request-id')).toMatch(UUID);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
  });

  it('requires sign-in for every other API path, known or not', async () => {
    for (const path of ['/api/me', '/api/nope', `/api/schools/${seed.schoolA}/members`]) {
      const res = await call(path);
      expect(res.status, path).toBe(401);
      expect(((await res.json()) as ErrorJson).error.code).toBe('unauthenticated');
    }
  });

  it('answers unknown paths with a JSON 404 that carries the request id', async () => {
    const res = await call('/api/nope', { session: await sessionFor(seed.users.aOwner) });
    expect(res.status).toBe(404);
    const body = (await res.json()) as ErrorJson;
    expect(body.error.code).toBe('not_found');
    expect(body.error.requestId).toBe(res.headers.get('x-request-id'));
  });

  it('refuses bodies over 64 KB before looking at the session', async () => {
    const body = { name: 'x'.repeat(70_000), slug: 'big-school' };
    const res = await call('/api/schools', { method: 'POST', body });
    expect(res.status).toBe(413);
    expect(((await res.json()) as ErrorJson).error.code).toBe('payload_too_large');
  });

  it('treats malformed JSON as a client error', async () => {
    const session = await sessionFor(seed.users.aOwner);
    const res = await call('/api/schools', { method: 'POST', session, body: '{"name":' });
    expect(res.status).toBe(400);
  });

  it('refuses writes sent from another site, even with a valid session', async () => {
    const session = await sessionFor(seed.users.aOwner);
    for (const origin of ['https://evil.example', 'https://sub.kiwiteach.test', 'null']) {
      const res = await call('/api/schools', {
        method: 'POST',
        session,
        origin,
        body: { name: 'Evil', slug: 'evil-school' },
      });
      expect(res.status, origin).toBe(403);
      expect(((await res.json()) as ErrorJson).error.code).toBe('cross_origin');
    }
    const fetchSite = await call('/api/auth/sign-out', {
      method: 'POST',
      origin: null,
      headers: { 'sec-fetch-site': 'cross-site' },
    });
    expect(fetchSite.status).toBe(403);
  });
});
