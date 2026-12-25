import { env } from 'cloudflare:workers';
import type { AccessToken } from '@kiwiteach/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { call, callAs, type ErrorJson, onPlan, seed, sessionFor } from './support';

/** KiwiTeach as an MCP server: access tokens and the /api/mcp JSON-RPC endpoint. */

const { schoolA, schoolB, users } = seed;
const tokensPath = (school: string) => `/api/schools/${school}/access-tokens`;
type Made = { token: AccessToken; secret: string };
type Listed = { tokens: AccessToken[]; tools: string[] };
type Rpc = {
  id: number | null;
  result?: Record<string, unknown> & {
    tools?: { name: string; annotations: { readOnlyHint: boolean } }[];
    content?: { type: string; text: string }[];
    isError?: boolean;
  };
  error?: { code: number; message: string };
};

async function makeToken(userId: string, school = schoolA, name = 'Claude Desktop') {
  const res = await callAs<Made & ErrorJson>(userId, tokensPath(school), {
    method: 'POST',
    body: { name },
  });
  return res;
}

function mcp(secret: string | null, body: unknown, origin: string | null = null) {
  return call('/api/mcp', {
    method: 'POST',
    body,
    origin,
    headers: secret ? { authorization: `Bearer ${secret}` } : {},
  });
}

async function rpc(secret: string, method: string, params: unknown = {}, id = 1): Promise<Rpc> {
  const res = await mcp(secret, { jsonrpc: '2.0', id, method, params });
  expect(res.status).toBe(200);
  return (await res.json()) as Rpc;
}

beforeAll(async () => {
  await onPlan(schoolA, 'pro');
  await onPlan(schoolB, 'enterprise');
  await env.DB.batch([
    env.DB.prepare(
      `insert into school_classes (id, school_id, name, join_code) values (?, ?, 'Alpha 11', 'MCPALPHA11'), (?, ?, 'Beta 12', 'MCPBETA012')`,
    ).bind(crypto.randomUUID(), schoolA, crypto.randomUUID(), schoolB),
  ]);
});

describe('access tokens', () => {
  it('shows the token once, stores only its hash and lists it with the allowed tools', async () => {
    const made = await makeToken(users.aTeacher);
    expect(made.status).toBe(200);
    expect(made.body.secret).toMatch(/^kt_pat_/);
    expect(made.body.token.prefix).toBe(made.body.secret.slice(0, 12));
    const stored = await env.DB.prepare(
      'select token_hash from personal_access_tokens where id = ?',
    )
      .bind(made.body.token.id)
      .first<{ token_hash: string }>();
    expect(stored?.token_hash).toHaveLength(64);
    expect(stored?.token_hash).not.toContain(made.body.secret);

    const list = await callAs<Listed>(users.aTeacher, tokensPath(schoolA));
    expect(list.body.tokens.map((t) => t.id)).toContain(made.body.token.id);
    expect(JSON.stringify(list.body)).not.toContain(made.body.secret);
    expect(list.body.tools).toContain('list_classes');
    expect(list.body.tools).not.toContain('ai_usage_stats');
    expect(list.body.tools).toContain('create_class_test');
    expect(list.body.tools).not.toContain('publish_online_exam');
  });

  it('is per person and per school (404 outside, 403 for students)', async () => {
    expect((await makeToken(users.bTeacher, schoolA)).status).toBe(404);
    expect((await makeToken(users.aStudent, schoolA)).status).toBe(403);
    // `both` teaches in A and is a student in B.
    expect((await makeToken(users.both, schoolB)).status).toBe(403);
    const mine = await makeToken(users.aTeacher);
    const other = await callAs<ErrorJson>(users.aOwner, tokensPath(schoolA));
    expect(JSON.stringify(other.body)).not.toContain(mine.body.token.id);
    const revoke = await callAs<ErrorJson>(
      users.aOwner,
      `${tokensPath(schoolA)}/${mine.body.token.id}`,
      { method: 'DELETE' },
    );
    expect(revoke.status).toBe(404);
  });
});

describe('/api/mcp', () => {
  it('refuses calls without a valid Bearer token', async () => {
    const none = await mcp(null, { jsonrpc: '2.0', id: 1, method: 'initialize' });
    expect(none.status).toBe(401);
    expect(none.headers.get('www-authenticate')).toContain('Bearer');
    const wrong = await mcp('kt_pat_nottherealtoken', { jsonrpc: '2.0', id: 1, method: 'ping' });
    expect(wrong.status).toBe(401);
    // A session cookie is not enough.
    const cookie = await call('/api/mcp', {
      method: 'POST',
      session: await sessionFor(users.aTeacher),
      body: { jsonrpc: '2.0', id: 1, method: 'ping' },
    });
    expect(cookie.status).toBe(401);
  });

  it('speaks MCP: initialize, notifications, ping, tools/list and tools/call', async () => {
    const { secret } = (await makeToken(users.aTeacher)).body;
    const init = await rpc(secret, 'initialize', { protocolVersion: '2025-03-26' });
    expect(init.result?.protocolVersion).toBe('2025-03-26');
    expect(init.result?.serverInfo).toMatchObject({ name: 'kiwiteach' });
    const note = await mcp(secret, { jsonrpc: '2.0', method: 'notifications/initialized' });
    expect(note.status).toBe(202);
    expect((await rpc(secret, 'ping')).result).toEqual({});
    expect((await rpc(secret, 'resources/list')).error?.code).toBe(-32601);

    // Desktop apps send no Origin of ours; the token is the check.
    const crossSite = await mcp(
      secret,
      { jsonrpc: '2.0', id: 9, method: 'ping' },
      'https://evil.example',
    );
    expect(crossSite.status).toBe(200);

    const list = await rpc(secret, 'tools/list');
    const names = list.result?.tools?.map((t) => t.name) ?? [];
    expect(names).toContain('list_classes');
    expect(names).not.toContain('make_chart');
    expect(names).not.toContain('draft_questions_from_file');
    expect(names).not.toContain('save_questions_as_test');
    expect(names).not.toContain('publish_online_exam');
    expect(names).not.toContain('delete_class_test');
    expect(names).not.toContain('ai_usage_stats');
    // Making a draft paper is the one tool that adds anything.
    expect(
      list.result?.tools?.filter((t) => !t.annotations.readOnlyHint).map((t) => t.name),
    ).toEqual(['create_class_test']);

    const classes = await rpc(secret, 'tools/call', { name: 'list_classes', arguments: {} });
    expect(classes.result?.isError).toBeUndefined();
    const text = classes.result?.content?.[0]?.text ?? '';
    expect(text).toContain('Alpha 11');
    expect(text).not.toContain('Beta 12');

    const write = await rpc(secret, 'tools/call', {
      name: 'publish_online_exam',
      arguments: { testId: crypto.randomUUID() },
    });
    expect(write.result?.isError).toBe(true);
    const forbidden = await rpc(secret, 'tools/call', { name: 'ai_usage_stats', arguments: {} });
    expect(forbidden.result?.isError).toBe(true);

    const audit = await env.DB.prepare(
      "select count(*) as n from audit_log where school_id = ? and action = 'mcp.tool.list_classes'",
    )
      .bind(schoolA)
      .first<{ n: number }>();
    expect(audit?.n).toBeGreaterThan(0);
  });

  it('offers owners the tools their role allows', async () => {
    const { secret } = (await makeToken(users.aOwner)).body;
    const names = (await rpc(secret, 'tools/list')).result?.tools?.map((t) => t.name) ?? [];
    expect(names).toContain('ai_usage_stats');
  });

  it('keeps each token in its own school', async () => {
    const { secret } = (await makeToken(users.bTeacher, schoolB)).body;
    const text =
      (await rpc(secret, 'tools/call', { name: 'list_classes', arguments: {} })).result
        ?.content?.[0]?.text ?? '';
    expect(text).toContain('Beta 12');
    expect(text).not.toContain('Alpha 11');
  });

  it('stops working when revoked, expired or when the person leaves the school', async () => {
    const revoked = (await makeToken(users.aTeacher)).body;
    const del = await callAs(users.aTeacher, `${tokensPath(schoolA)}/${revoked.token.id}`, {
      method: 'DELETE',
    });
    expect(del.status).toBe(200);
    expect((await mcp(revoked.secret, { jsonrpc: '2.0', id: 1, method: 'ping' })).status).toBe(401);

    const expired = (await makeToken(users.aTeacher)).body;
    await env.DB.prepare('update personal_access_tokens set expires_at = 1 where id = ?')
      .bind(expired.token.id)
      .run();
    expect((await mcp(expired.secret, { jsonrpc: '2.0', id: 1, method: 'ping' })).status).toBe(401);

    const leaver = crypto.randomUUID();
    await sessionFor(leaver);
    await env.DB.prepare(
      "insert into memberships (school_id, user_id, role) values (?, ?, 'teacher')",
    )
      .bind(schoolA, leaver)
      .run();
    const kept = (await makeToken(leaver)).body;
    expect((await rpc(kept.secret, 'tools/list')).result?.tools?.length).toBeGreaterThan(0);
    await env.DB.prepare('delete from memberships where school_id = ? and user_id = ?')
      .bind(schoolA, leaver)
      .run();
    const gone = await mcp(kept.secret, { jsonrpc: '2.0', id: 1, method: 'tools/list' });
    expect(gone.status).toBe(403);
    expect(((await gone.json()) as ErrorJson).error.code).toBe('token_school_gone');
  });

  it('works only while the school is on a paid plan', async () => {
    const { secret } = (await makeToken(users.aTeacher)).body;
    await onPlan(schoolA, 'starter');
    try {
      const ended = await rpc(secret, 'tools/call', { name: 'list_classes', arguments: {} });
      expect(ended.result?.isError).toBe(true);
      expect(ended.result?.content?.[0]?.text).toContain('paid KiwiTeach plan');
      const refused = await makeToken(users.aTeacher);
      expect(refused.status).toBe(403);
      expect(refused.body.error.code).toBe('plan_paid_only');
    } finally {
      await onPlan(schoolA, 'pro');
    }
    const back = await rpc(secret, 'tools/call', { name: 'list_classes', arguments: {} });
    expect(back.result?.isError).toBeUndefined();
  });

  it('records when a token was last used', async () => {
    const made = (await makeToken(users.aTeacher)).body;
    await rpc(made.secret, 'ping');
    const row = await env.DB.prepare('select last_used_at from personal_access_tokens where id = ?')
      .bind(made.token.id)
      .first<{ last_used_at: number | null }>();
    expect(row?.last_used_at).not.toBeNull();
  });
});
