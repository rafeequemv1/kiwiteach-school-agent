import { env } from 'cloudflare:workers';
import type { ApprovalCard, ChatEvent, McpServer } from '@kiwiteach/shared';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { call, callAs, type ErrorJson, seed, sessionFor } from './support';

/** MCP connect: adding a remote server, its tools, and the agent calling them after approval. */

const teacher = seed.users.aTeacher;
const school = seed.schoolA;
const base = `/api/schools/${school}/mcp/servers`;
const MCP_URL = 'https://mcp.example.com/mcp';
const TOKEN = 'secret-token-123';

type Reply = Response | ((body: Record<string, unknown>) => Response);
let listReply: Reply | null = null;
let mcpCalls: { method: string; auth: string | null; session: string | null }[] = [];
const fetched: string[] = [];

const json = (body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    headers: { 'content-type': 'application/json', ...headers },
  });

function mcpServer(body: Record<string, unknown>, auth: string | null): Response {
  const id = body.id;
  if (auth !== `Bearer ${TOKEN}`) return new Response('no', { status: 401 });
  switch (body.method) {
    case 'initialize':
      return json(
        { jsonrpc: '2.0', id, result: { protocolVersion: '2025-06-18', capabilities: {} } },
        { 'mcp-session-id': 'sess-1' },
      );
    case 'notifications/initialized':
      return new Response(null, { status: 202 });
    case 'tools/list':
      if (listReply) return typeof listReply === 'function' ? listReply(body) : listReply;
      return json({
        jsonrpc: '2.0',
        id,
        result: {
          tools: [
            {
              name: 'echo',
              description: 'Echoes text',
              inputSchema: { type: 'object', properties: { text: { type: 'string' } } },
            },
            { name: 'delete_all', description: 'Deletes everything', inputSchema: {} },
            { name: 'bad name!', description: 'skipped' },
          ],
        },
      });
    case 'tools/call': {
      const params = body.params as { name: string; arguments: { text?: string } };
      const msg = {
        jsonrpc: '2.0',
        id,
        result: { content: [{ type: 'text', text: `echo: ${params.arguments.text ?? ''}` }] },
      };
      return new Response(`event: message\ndata: ${JSON.stringify(msg)}\n\n`, {
        headers: { 'content-type': 'text/event-stream' },
      });
    }
    default:
      return json({ jsonrpc: '2.0', id, error: { code: -32601, message: 'no' } });
  }
}

beforeAll(async () => {
  await env.DB.prepare('update ai_budgets set monthly_limit_micros = 50000000 where school_id = ?')
    .bind(school)
    .run();
});

beforeEach(() => {
  listReply = null;
  mcpCalls = [];
  fetched.length = 0;
  const real = globalThis.fetch;
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const req = new Request(input as RequestInfo, init);
    const url = new URL(req.url);
    if (url.hostname === 'example.test') return real(input as RequestInfo, init);
    fetched.push(req.url);
    if (url.hostname === 'cloudflare-dns.com') {
      const name = url.searchParams.get('name');
      const type = url.searchParams.get('type');
      const data = name === 'rebind.example.com' ? '10.0.0.8' : '93.184.216.34';
      return json({ Answer: type === 'A' ? [{ type: 1, data }] : [] });
    }
    if (req.url === MCP_URL) {
      expect(req.redirect).toBe('manual');
      const body = (await req.json()) as Record<string, unknown>;
      mcpCalls.push({
        method: String(body.method),
        auth: req.headers.get('authorization'),
        session: req.headers.get('mcp-session-id'),
      });
      return mcpServer(body, req.headers.get('authorization'));
    }
    if (url.hostname === 'redirect.example.com') {
      return new Response(null, { status: 302, headers: { location: 'https://127.0.0.1/' } });
    }
    throw new Error(`unexpected fetch ${req.url}`);
  });
});

afterEach(() => vi.restoreAllMocks());

const add = (body: Record<string, unknown>, userId = teacher, schoolId = school) =>
  callAs<{ server: McpServer } & ErrorJson>(userId, `/api/schools/${schoolId}/mcp/servers`, {
    method: 'POST',
    body,
  });

let serverId = '';

describe('mcp servers', () => {
  it('connects a server, lists its tools (off at first) and keeps the token encrypted', async () => {
    const r = await add({ name: 'Notes', url: MCP_URL, token: TOKEN });
    expect(r.status).toBe(201);
    serverId = r.body.server.id;
    expect(r.body.server).toMatchObject({ name: 'Notes', url: MCP_URL, hasToken: true });
    expect(r.body.server.tools.map((t) => [t.name, t.enabled])).toEqual([
      ['echo', false],
      ['delete_all', false],
    ]);
    expect(JSON.stringify(r.body)).not.toContain(TOKEN);
    expect(mcpCalls.map((c) => c.method)).toEqual([
      'initialize',
      'notifications/initialized',
      'tools/list',
    ]);
    expect(mcpCalls[2]?.session).toBe('sess-1');
    const row = await env.DB.prepare('select token_enc from mcp_servers where id = ?')
      .bind(serverId)
      .first<{ token_enc: string }>();
    expect(row?.token_enc).toMatch(/^v1\./);
    expect(row?.token_enc).not.toContain(TOKEN);
  });

  it('refuses private, loopback and non-https addresses before any request', async () => {
    for (const url of [
      'http://mcp.example.com/mcp',
      'https://127.0.0.1/mcp',
      'https://[::1]/mcp',
      'https://169.254.169.254/',
      'https://localhost:8443/',
      'https://rebind.example.com/mcp',
    ]) {
      const r = await add({ name: 'Bad', url });
      expect(r.status, url).toBe(400);
      expect(r.body.error.code).toBe('mcp_url_refused');
    }
    expect(fetched.filter((u) => !u.startsWith('https://cloudflare-dns.com'))).toEqual([]);
    const redirect = await add({ name: 'Bounce', url: 'https://redirect.example.com/mcp' });
    expect(redirect.status).toBe(502);
    expect(fetched).not.toContain('https://127.0.0.1/');
  });

  it('caps the size of what a server sends and says so', async () => {
    listReply = (body) =>
      json({ jsonrpc: '2.0', id: body.id, result: { tools: [], pad: 'x'.repeat(600_000) } });
    const r = await callAs<ErrorJson>(teacher, `${base}/${serverId}/refresh`, { method: 'POST' });
    expect(r.status).toBe(502);
    expect(r.body.error.code).toBe('mcp_failed');
    const list = await callAs<{ servers: McpServer[] }>(teacher, base);
    expect(list.body.servers[0]?.lastError).toContain('too much');
    expect(list.body.servers[0]?.tools).toHaveLength(2);
  });

  it('keeps servers to their teacher and school', async () => {
    const path = `${base}/${serverId}`;
    const before = fetched.length;
    expect((await add({ name: 'X', url: MCP_URL }, seed.users.bTeacher)).status).toBe(404);
    expect((await add({ name: 'X', url: MCP_URL }, seed.users.aStudent)).status).toBe(403);
    expect(fetched.length).toBe(before);
    expect((await callAs(seed.users.bTeacher, base)).status).toBe(404);
    const colleague = await callAs<{ servers: McpServer[] }>(seed.users.both, base);
    expect(colleague.body.servers).toEqual([]);
    for (const [method, body] of [
      ['PATCH', { enabled: false }],
      ['DELETE', undefined],
    ] as const) {
      expect((await callAs(seed.users.both, path, { method, body })).status).toBe(404);
    }
    expect((await callAs(seed.users.both, `${path}/refresh`, { method: 'POST' })).status).toBe(404);
  });
});

async function ask(question: string, chatId = crypto.randomUUID()) {
  const res = await call(`/api/schools/${school}/chats/${chatId}/ask`, {
    method: 'POST',
    body: { question },
    session: await sessionFor(teacher),
  });
  const events = (await res.text())
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l) as ChatEvent);
  return { chatId, events };
}

const approve = (chatId: string, token: string, userId = teacher) =>
  callAs<ErrorJson & { result: Record<string, unknown> }>(
    userId,
    `/api/schools/${school}/chats/${chatId}/approve`,
    { method: 'POST', body: { token } },
  );

describe('mcp tools in the chat', () => {
  it('offers only enabled tools, and runs a call only after approval', async () => {
    const off = await ask('Use echo [[tool:mcp_notes_echo {"text":"hi"}]]');
    expect(off.events.some((e) => e.type === 'approval')).toBe(false);

    const on = await callAs<{ server: McpServer }>(teacher, `${base}/${serverId}`, {
      method: 'PATCH',
      body: { tools: { echo: true } },
    });
    expect(on.body.server.tools.find((t) => t.name === 'echo')?.enabled).toBe(true);

    mcpCalls = [];
    const r = await ask('Use echo [[tool:mcp_notes_echo {"text":"hi"}]]');
    const card = r.events.find((e) => e.type === 'approval') as
      | { approval: ApprovalCard }
      | undefined;
    expect(card?.approval).toMatchObject({
      tool: 'mcp_call',
      mcp: { server: 'Notes', tool: 'echo', input: '{"text":"hi"}' },
    });
    expect(r.events.find((e) => e.type === 'step_done')).toMatchObject({
      step: { name: 'mcp_call', ok: true },
    });
    expect(mcpCalls).toEqual([]);

    const token = card?.approval.token ?? '';
    expect((await approve(r.chatId, token, seed.users.both)).body.error.code).toBe(
      'approval_invalid',
    );
    const ok = await approve(r.chatId, token);
    expect(ok.status).toBe(200);
    expect(ok.body.result).toEqual({
      kind: 'mcp_result',
      server: 'Notes',
      tool: 'echo',
      text: 'echo: hi',
      isError: false,
    });
    expect(mcpCalls.map((c) => c.method)).toContain('tools/call');
    expect(mcpCalls.every((c) => c.auth === `Bearer ${TOKEN}`)).toBe(true);
    expect((await approve(r.chatId, token)).status).toBe(409);

    // The approved result reaches the model on the next question (the app asks it to sum up).
    const next = await ask('Summarise what echo sent back.', r.chatId);
    const said = next.events.map((e) => (e.type === 'delta' ? e.text : '')).join('');
    expect(said).toContain('The connected tool said: echo: hi');
    // Only on the question right after the approval.
    const later = await ask('Thanks, and then?', r.chatId);
    expect(later.events.map((e) => (e.type === 'delta' ? e.text : '')).join('')).not.toContain(
      'connected tool said',
    );
  });

  it('refuses an approved card once the tool is switched off', async () => {
    const r = await ask('Use echo again [[tool:mcp_notes_echo {"text":"x"}]]');
    const card = r.events.find((e) => e.type === 'approval') as { approval: ApprovalCard };
    await callAs(teacher, `${base}/${serverId}`, {
      method: 'PATCH',
      body: { tools: { echo: false } },
    });
    const res = await approve(r.chatId, card.approval.token);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('mcp_tool_disabled');
  });

  it('deletes a server', async () => {
    expect((await callAs(teacher, `${base}/${serverId}`, { method: 'DELETE' })).status).toBe(200);
    const list = await callAs<{ servers: McpServer[] }>(teacher, base);
    expect(list.body.servers).toEqual([]);
  });
});
