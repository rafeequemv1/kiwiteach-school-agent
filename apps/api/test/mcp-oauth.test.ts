import { env, exports } from 'cloudflare:workers';
import type { AccessToken, McpConnectRequest } from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { sha256Base64url } from '../src/auth/crypto';
import { redirectAllowed, redirectMatches } from '../src/mcp-server/oauth';
import wranglerText from '../wrangler.jsonc?raw';
import { TEST_ORIGIN } from './constants';
import {
  buildRequest,
  call,
  callAs,
  type ErrorJson,
  onPlan,
  seed,
  sessionCookie,
  sessionFor,
  setCookie,
} from './support';

/** Connecting an app by signing in (OAuth), on a paid plan only. */

const { schoolA, schoolB, users } = seed;
const REDIRECT = 'https://claude.example/api/mcp/auth_callback';
const VERIFIER = 'v'.repeat(50);

beforeAll(async () => {
  await onPlan(schoolA, 'pro');
});

async function register(redirect = REDIRECT, name = 'Claude') {
  const res = await call('/api/oauth/register', {
    method: 'POST',
    origin: 'https://claude.example',
    body: { client_name: name, redirect_uris: [redirect] },
  });
  return { status: res.status, body: (await res.json()) as { client_id: string; error?: string } };
}

async function authorize(clientId: string, more: Record<string, string> = {}) {
  const q = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: REDIRECT,
    state: 'st&1',
    code_challenge: await sha256Base64url(VERIFIER),
    code_challenge_method: 'S256',
    resource: `${TEST_ORIGIN}/api/mcp`,
    ...more,
  });
  return call(`/api/oauth/authorize?${q}`);
}

/** The consent page's calls: the session and the waiting request travel as cookies. */
async function connect(userId: string, flow: string, body?: unknown) {
  const req = buildRequest('/api/mcp-connect', { method: body ? 'POST' : 'GET', body });
  req.headers.set(
    'cookie',
    `${sessionCookie(await sessionFor(userId))}; __Host-kt_connect=${flow}`,
  );
  return exports.default.fetch(req);
}

async function flowFor(clientId: string, more: Record<string, string> = {}): Promise<string> {
  const res = await authorize(clientId, more);
  expect(res.status).toBe(302);
  expect(res.headers.get('location')).toBe('/app/connect-app');
  return setCookie(res, '__Host-kt_connect') ?? '';
}

function token(body: Record<string, string>) {
  return exports.default.fetch(
    new Request(`${TEST_ORIGIN}/api/oauth/token`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'authorization_code', ...body }),
    }),
  );
}

/** Everything up to the code, as `userId` allowing `school`. */
async function codeFor(userId: string, school: string) {
  const clientId = (await register()).body.client_id;
  const flow = await flowFor(clientId);
  const asked = (await (await connect(userId, flow)).json()) as McpConnectRequest;
  const res = await connect(userId, flow, { allow: true, nonce: asked.nonce, schoolId: school });
  const body = (await res.json()) as { redirect: string } & ErrorJson;
  const back = res.status === 200 ? new URL(body.redirect) : null;
  return { status: res.status, body, back, clientId, asked, code: back?.searchParams.get('code') };
}

describe('finding the sign-in', () => {
  it('points from the 401 to the metadata, which the Worker (not the static files) serves', async () => {
    const res = await call('/api/mcp', { method: 'POST', body: {}, origin: null });
    expect(res.status).toBe(401);
    const where = /resource_metadata="([^"]+)"/.exec(res.headers.get('www-authenticate') ?? '');
    const path = new URL(where?.[1] ?? '').pathname;
    const resource = (await (await call(path)).json()) as Record<string, unknown>;
    expect(resource).toMatchObject({
      resource: `${TEST_ORIGIN}/api/mcp`,
      authorization_servers: [TEST_ORIGIN],
    });
    const server = (await (await call('/.well-known/oauth-authorization-server')).json()) as Record<
      string,
      unknown
    >;
    expect(server).toMatchObject({
      issuer: TEST_ORIGIN,
      token_endpoint: `${TEST_ORIGIN}/api/oauth/token`,
      code_challenge_methods_supported: ['S256'],
    });
    expect(wranglerText).toContain('"/.well-known/oauth-*"');
  });
});

describe('return addresses', () => {
  it('takes https, this computer and app schemes; never script, data or plain http', () => {
    for (const ok of [
      REDIRECT,
      'http://localhost:33418/cb',
      'http://127.0.0.1/cb',
      'cursor://x/cb',
    ])
      expect(redirectAllowed(ok), ok).toBe(true);
    for (const bad of [
      'http://evil.example/cb',
      'javascript://x/%0aalert(1)',
      'data:text/html,x',
      'https://a@evil.example/',
      'https://x.example/#f',
      'nonsense',
    ])
      expect(redirectAllowed(bad), bad).toBe(false);
  });

  it('must be the registered one; only the port of this computer may change', () => {
    expect(redirectMatches([REDIRECT], REDIRECT)).toBe(true);
    expect(redirectMatches([REDIRECT], `${REDIRECT}/more`)).toBe(false);
    expect(redirectMatches(['http://localhost:1/cb'], 'http://localhost:999/cb')).toBe(true);
    expect(redirectMatches(['http://localhost:1/cb'], 'http://localhost:999/other')).toBe(false);
  });

  it('refuses to register a bad one, and never redirects to an unregistered one', async () => {
    expect((await register('http://evil.example/cb')).status).toBe(400);
    const { client_id } = (await register()).body;
    const res = await authorize(client_id, { redirect_uri: 'https://evil.example/cb' });
    expect(res.headers.get('location')).toBe('/app/connect-app?problem=app');
    const forged = await authorize(`${client_id.slice(0, -4)}0000`);
    expect(forged.headers.get('location')).toBe('/app/connect-app?problem=app');
  });

  it('asks for PKCE and for this server only', async () => {
    const { client_id } = (await register()).body;
    const plain = await authorize(client_id, { code_challenge_method: 'plain' });
    expect(new URL(plain.headers.get('location') ?? '').searchParams.get('error')).toBe(
      'invalid_request',
    );
    const other = await authorize(client_id, { resource: 'https://other.example/mcp' });
    expect(other.headers.get('location')).toContain('error=invalid_target');
  });
});

describe('allowing an app', () => {
  it('gives a paid school a working token, once per code', async () => {
    const got = await codeFor(users.aTeacher, schoolA);
    expect(got.asked).toMatchObject({ appName: 'Claude', sendsTo: 'claude.example' });
    expect(got.asked.schools.find((s) => s.id === schoolA)?.paid).toBe(true);
    expect(got.back?.origin).toBe('https://claude.example');
    expect(got.back?.searchParams.get('state')).toBe('st&1');

    const sent = {
      code: got.code ?? '',
      client_id: got.clientId,
      redirect_uri: REDIRECT,
      code_verifier: VERIFIER,
    };
    expect((await token({ ...sent, code_verifier: 'w'.repeat(50) })).status).toBe(400);
    const otherClient = (await register(REDIRECT, 'Other')).body.client_id;
    expect((await token({ ...sent, client_id: otherClient })).status).toBe(400);

    const ok = await token(sent);
    expect(ok.status).toBe(200);
    const made = (await ok.json()) as { access_token: string; token_type: string };
    const ping = () =>
      call('/api/mcp', {
        method: 'POST',
        origin: null,
        body: { jsonrpc: '2.0', id: 1, method: 'ping' },
        headers: { authorization: `Bearer ${made.access_token}` },
      });
    expect((await ping()).status).toBe(200);
    const list = await callAs<{ tokens: AccessToken[]; paid: boolean }>(
      users.aTeacher,
      `/api/schools/${schoolA}/access-tokens`,
    );
    expect(list.body.paid).toBe(true);
    expect(list.body.tokens.map((t) => t.name)).toContain('Claude');

    // The code again: refused, and the token it made ends (RFC 6749, 4.1.2).
    const again = await token(sent);
    expect(again.status).toBe(400);
    expect(((await again.json()) as { error: string }).error).toBe('invalid_grant');
    expect((await ping()).status).toBe(401);
  });

  it('refuses unpaid schools, other schools and students', async () => {
    const free = await codeFor(users.bTeacher, schoolB);
    expect(free.asked.schools.find((s) => s.id === schoolB)?.paid).toBe(false);
    expect(free.status).toBe(403);
    expect(free.body.error.code).toBe('plan_paid_only');
    expect((await codeFor(users.bTeacher, schoolA)).status).toBe(404);
    const student = await codeFor(users.aStudent, schoolA);
    expect(student.asked.schools).toEqual([]);
    expect(student.status).toBe(403);
  });

  it('sends a refusal back, and needs the sign-in, the cookie and its nonce', async () => {
    const flow = await flowFor((await register()).body.client_id);
    const { nonce } = (await (await connect(users.aTeacher, flow)).json()) as McpConnectRequest;
    const no = await connect(users.aTeacher, flow, { allow: false, nonce });
    const { redirect } = (await no.json()) as { redirect: string };
    expect(new URL(redirect).searchParams.get('error')).toBe('access_denied');
    const wrong = await connect(users.aTeacher, flow, {
      allow: true,
      nonce: 'n'.repeat(24),
      schoolId: schoolA,
    });
    expect(wrong.status).toBe(410);
    expect((await call('/api/mcp-connect')).status).toBe(401);
    expect((await callAs(users.aTeacher, '/api/mcp-connect')).status).toBe(410);
    const crossSite = buildRequest('/api/mcp-connect', {
      method: 'POST',
      origin: 'https://evil.example',
      body: { allow: true, nonce, schoolId: schoolA },
    });
    expect((await exports.default.fetch(crossSite)).status).toBe(403);
  });

  it('refuses a code after its minute', async () => {
    const got = await codeFor(users.aTeacher, schoolA);
    const { makeCode, readCode } = await import('../src/mcp-server/oauth');
    const secret = env.AUTH_SECRET;
    const inside = await readCode(secret, got.code ?? '');
    if (!inside) throw new Error('no code');
    const old = await makeCode(secret, { ...inside, exp: 1 });
    const res = await token({
      code: old,
      client_id: got.clientId,
      redirect_uri: REDIRECT,
      code_verifier: VERIFIER,
    });
    expect(res.status).toBe(400);
  });
});
