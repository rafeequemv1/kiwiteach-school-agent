import { MAX_MCP_TOOLS } from '@kiwiteach/shared';
import { ApiError } from '../errors';
import { assertPublicHost, checkMcpUrl, dohResolver, type Resolver } from './url-guard';

/**
 * A small MCP client over Streamable HTTP (JSON-RPC POSTs answered with JSON
 * or server-sent events). Every exchange (handshake and request) must finish
 * within MCP_TIMEOUT_MS, each response body is cut off at
 * MAX_MCP_RESPONSE_BYTES, and redirects are refused.
 */

export const MCP_TIMEOUT_MS = 10_000;
export const MAX_MCP_RESPONSE_BYTES = 512 * 1024;
const PROTOCOL_VERSION = '2025-06-18';
const MAX_PAGES = 3;
const TOOL_NAME = /^[A-Za-z0-9_.-]{1,64}$/;

export interface McpDeps {
  fetch: typeof fetch;
  resolve: Resolver;
}

/** The Worker's own fetch (looked up per call, so tests can replace it). */
export const liveDeps = (): McpDeps => {
  const f: typeof fetch = (input, init) => globalThis.fetch(input, init);
  return { fetch: f, resolve: dohResolver(f) };
};

export interface McpTarget {
  url: string;
  token: string | null;
}

export interface ListedTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

const failed = (message: string) => new ApiError(502, 'mcp_failed', message);
const tooSlow = () => new ApiError(504, 'mcp_timeout', 'The server took too long to answer.');

/** The body as text, refusing more than `max` bytes. */
async function readCapped(res: Response, max: number): Promise<string> {
  const length = Number(res.headers.get('content-length') ?? '0');
  if (length > max) {
    await res.body?.cancel();
    throw failed('The server sent too much data.');
  }
  if (!res.body) return '';
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) {
      await reader.cancel();
      throw failed('The server sent too much data.');
    }
    chunks.push(value);
  }
  const all = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) {
    all.set(c, at);
    at += c.byteLength;
  }
  return new TextDecoder().decode(all);
}

interface RpcMessage {
  id?: unknown;
  result?: unknown;
  error?: { message?: unknown };
}

/** The JSON-RPC reply with this id, from a JSON body or an event stream. */
function replyIn(text: string, contentType: string, id: number): RpcMessage | undefined {
  const messages: unknown[] = [];
  const add = (raw: string) => {
    try {
      const parsed: unknown = JSON.parse(raw);
      messages.push(...(Array.isArray(parsed) ? parsed : [parsed]));
    } catch {
      // Not JSON: ignore this piece.
    }
  };
  if (contentType.includes('text/event-stream')) {
    for (const event of text.replace(/\r/g, '').split('\n\n')) {
      const data = event
        .split('\n')
        .filter((l) => l.startsWith('data:'))
        .map((l) => l.slice(5).trimStart())
        .join('\n');
      if (data) add(data);
    }
  } else {
    add(text);
  }
  return messages.find(
    (m): m is RpcMessage => !!m && typeof m === 'object' && (m as RpcMessage).id === id,
  );
}

class Session {
  private nextId = 1;
  private sessionId: string | null = null;
  constructor(
    private readonly target: McpTarget,
    private readonly deps: McpDeps,
    private readonly deadline: number,
  ) {}

  private async post(body: unknown): Promise<Response> {
    const headers = new Headers({
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      'mcp-protocol-version': PROTOCOL_VERSION,
      'user-agent': 'KiwiTeach-MCP-Client/1',
    });
    if (this.target.token) headers.set('authorization', `Bearer ${this.target.token}`);
    if (this.sessionId) headers.set('mcp-session-id', this.sessionId);
    const left = this.deadline - Date.now();
    if (left <= 0) throw tooSlow();
    let res: Response;
    try {
      res = await this.deps.fetch(this.target.url, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        redirect: 'manual',
        signal: AbortSignal.timeout(left),
      });
    } catch (err) {
      if (err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError')) {
        throw tooSlow();
      }
      throw new ApiError(502, 'mcp_unreachable', 'Could not reach that server.');
    }
    if (res.status >= 300 && res.status < 400) {
      await res.body?.cancel();
      throw failed('The server tried to redirect; use its final address.');
    }
    if (res.status === 401 || res.status === 403) {
      await res.body?.cancel();
      throw new ApiError(502, 'mcp_unauthorized', 'The server refused the token.');
    }
    return res;
  }

  async notify(method: string): Promise<void> {
    const res = await this.post({ jsonrpc: '2.0', method });
    await res.body?.cancel();
  }

  async request(method: string, params: Record<string, unknown>): Promise<unknown> {
    const id = this.nextId++;
    const res = await this.post({ jsonrpc: '2.0', id, method, params });
    if (!res.ok) {
      await res.body?.cancel();
      throw failed(`The server answered ${res.status}.`);
    }
    const session = res.headers.get('mcp-session-id');
    if (session && session.length <= 200) this.sessionId = session;
    let text: string;
    try {
      text = await readCapped(res, MAX_MCP_RESPONSE_BYTES);
    } catch (err) {
      if (err instanceof ApiError) throw err;
      throw tooSlow();
    }
    const reply = replyIn(text, res.headers.get('content-type') ?? '', id);
    if (!reply) throw failed('The server did not answer like an MCP server.');
    if (reply.error) {
      const message = typeof reply.error.message === 'string' ? reply.error.message : 'error';
      throw failed(`The server said: ${message.slice(0, 200)}`);
    }
    return reply.result;
  }
}

/** Checks the address, opens a session and runs `work` in it. */
async function withSession<T>(
  target: McpTarget,
  deps: McpDeps,
  work: (s: Session) => Promise<T>,
): Promise<T> {
  const url = checkMcpUrl(target.url);
  await assertPublicHost(url, deps.resolve);
  const session = new Session({ ...target, url: url.href }, deps, Date.now() + MCP_TIMEOUT_MS);
  await session.request('initialize', {
    protocolVersion: PROTOCOL_VERSION,
    capabilities: {},
    clientInfo: { name: 'KiwiTeach', version: '1.0.0' },
  });
  await session.notify('notifications/initialized');
  return work(session);
}

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');

/** The server's tools (at most MAX_MCP_TOOLS, with names the model can use). */
export function listTools(target: McpTarget, deps: McpDeps): Promise<ListedTool[]> {
  return withSession(target, deps, async (s) => {
    const tools: ListedTool[] = [];
    let cursor: string | undefined;
    for (let page = 0; page < MAX_PAGES && tools.length < MAX_MCP_TOOLS; page++) {
      const result = (await s.request('tools/list', cursor ? { cursor } : {})) as {
        tools?: unknown;
        nextCursor?: unknown;
      } | null;
      const list = Array.isArray(result?.tools) ? result.tools : [];
      for (const raw of list as Record<string, unknown>[]) {
        const name = raw?.name;
        if (typeof name !== 'string' || !TOOL_NAME.test(name)) continue;
        if (tools.some((t) => t.name === name)) continue;
        const schema = raw.inputSchema;
        tools.push({
          name,
          description: text(raw.description, 500),
          inputSchema:
            schema && typeof schema === 'object' && !Array.isArray(schema)
              ? (schema as Record<string, unknown>)
              : { type: 'object', properties: {} },
        });
        if (tools.length >= MAX_MCP_TOOLS) break;
      }
      cursor = typeof result?.nextCursor === 'string' ? result.nextCursor : undefined;
      if (!cursor) break;
    }
    return tools;
  });
}

/** Calls one tool; its text content, shortened, and whether it reported an error. */
export function callTool(
  target: McpTarget,
  deps: McpDeps,
  name: string,
  args: Record<string, unknown>,
  maxChars = 4000,
): Promise<{ text: string; isError: boolean }> {
  return withSession(target, deps, async (s) => {
    const result = (await s.request('tools/call', { name, arguments: args })) as {
      content?: unknown;
      isError?: unknown;
    } | null;
    const parts = Array.isArray(result?.content)
      ? (result.content as Record<string, unknown>[])
      : [];
    const out = parts
      .map((p) =>
        p?.type === 'text' && typeof p.text === 'string'
          ? p.text
          : `[${String(p?.type ?? 'data')}]`,
      )
      .join('\n')
      .trim();
    return { text: out.slice(0, maxChars), isError: result?.isError === true };
  });
}
