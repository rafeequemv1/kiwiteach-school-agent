import * as z from 'zod';
import { readSigned, signValue } from '../auth/signed';

/**
 * What the MCP sign-in hands out before there is an access token (decision
 * 0033): the client id, which holds the app's own name and return addresses,
 * and the one-minute code. Both are signed, so neither needs a table.
 */

const Client = z.object({ n: z.string(), r: z.array(z.string()).min(1) });
export interface McpClient {
  name: string;
  redirectUris: string[];
}

const Code = z.object({
  /** The access token's row id: using a code twice collides there. */
  id: z.uuid(),
  user: z.uuid(),
  school: z.uuid(),
  name: z.string(),
  client: z.string(),
  redirect: z.string(),
  challenge: z.string(),
  exp: z.number().int(),
});
export type McpCode = z.infer<typeof Code>;

export const CODE_SECONDS = 60;
export const MAX_REDIRECT_URIS = 8;
export const MAX_REDIRECT_LENGTH = 400;
const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);
/** Addresses a browser would run or read rather than hand to an app. */
const NEVER = /^(javascript|data|vbscript|file|blob|about|filesystem|view-source|ws|wss|ftp):/i;

/** An address we may send a code to: https, this computer over http, or an app's own scheme. */
export function redirectAllowed(uri: string): boolean {
  if (uri.length > MAX_REDIRECT_LENGTH || NEVER.test(uri)) return false;
  let url: URL;
  try {
    url = new URL(uri);
  } catch {
    return false;
  }
  if (url.hash || url.username || url.password) return false;
  if (url.protocol === 'https:') return true;
  if (url.protocol === 'http:') return LOOPBACK.has(url.hostname);
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(uri);
}

/** Exact match; for an app on this computer the port may differ (RFC 8252, 7.3). */
export function redirectMatches(registered: readonly string[], uri: string): boolean {
  if (!redirectAllowed(uri)) return false;
  if (registered.includes(uri)) return true;
  const asked = new URL(uri);
  if (asked.protocol !== 'http:') return false;
  return registered.some((r) => {
    const known = new URL(r);
    return (
      known.protocol === 'http:' &&
      known.hostname === asked.hostname &&
      known.pathname === asked.pathname &&
      known.search === asked.search
    );
  });
}

/** Who gets the access, for the consent page: a website's host, or null for an app on this computer. */
export function redirectHost(uri: string): string | null {
  const url = new URL(uri);
  return url.protocol === 'https:' ? url.host : null;
}

export const makeClientId = (secret: string, client: McpClient) =>
  signValue(secret, 'mcp-client', { n: client.name, r: client.redirectUris });

export async function readClientId(secret: string, id: string): Promise<McpClient | null> {
  const parsed = Client.safeParse(await readSigned(secret, 'mcp-client', id));
  return parsed.success ? { name: parsed.data.n, redirectUris: parsed.data.r } : null;
}

export const makeCode = (secret: string, code: McpCode) => signValue(secret, 'mcp-code', code);

export async function readCode(secret: string, code: string): Promise<McpCode | null> {
  const parsed = Code.safeParse(await readSigned(secret, 'mcp-code', code));
  return parsed.success ? parsed.data : null;
}
