import { exports } from 'cloudflare:workers';
import { importJWK, type JWK, type JWTPayload, SignJWT } from 'jose';
import { inject } from 'vitest';
import { TEST_KEY_ID, TEST_SUPABASE_URL } from './constants';

export const seed = inject('seed');
export const ISSUER = `${TEST_SUPABASE_URL}/auth/v1`;

const privateJwk = JSON.parse(inject('privateJwk')) as JWK;
let signingKey: ReturnType<typeof importJWK> | undefined;

export interface TokenOptions {
  claims?: JWTPayload;
  issuer?: string;
  audience?: string;
  /** Seconds since the epoch. Defaults to five minutes from now. */
  exp?: number;
  iat?: number;
}

/** A token shaped like a Supabase access token, signed with the run's test key. */
export async function tokenFor(userId: string, options: TokenOptions = {}): Promise<string> {
  signingKey ??= importJWK(privateJwk, 'ES256');
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({
    role: 'authenticated',
    email: `${userId.slice(0, 8)}@example.test`,
    ...options.claims,
  })
    .setProtectedHeader({ alg: 'ES256', kid: TEST_KEY_ID, typ: 'JWT' })
    .setSubject(userId)
    .setIssuer(options.issuer ?? ISSUER)
    .setAudience(options.audience ?? 'authenticated')
    .setIssuedAt(options.iat ?? now)
    .setExpirationTime(options.exp ?? now + 300)
    .sign(await signingKey);
}

export interface CallOptions {
  method?: string;
  token?: string;
  /** Sent as JSON; a string is sent as-is, for malformed-body tests. */
  body?: unknown;
  headers?: Record<string, string>;
}

/** Calls the Worker through its real entry point, like a browser would. */
export function call(path: string, options: CallOptions = {}): Promise<Response> {
  const headers = new Headers(options.headers);
  if (options.token) headers.set('authorization', `Bearer ${options.token}`);
  let body: string | undefined;
  if (options.body !== undefined) {
    headers.set('content-type', 'application/json');
    body = typeof options.body === 'string' ? options.body : JSON.stringify(options.body);
  }
  const request = new Request(`https://kiwiteach.test${path}`, {
    method: options.method ?? 'GET',
    headers,
    body,
  });
  return exports.default.fetch(request);
}

export interface ErrorJson {
  error: { code: string; message: string; requestId?: string; details?: Record<string, string[]> };
}

/** Signs in as `userId`, calls the route and parses the JSON reply. */
export async function callAs<T = unknown>(
  userId: string,
  path: string,
  options: CallOptions & { token?: never; claims?: JWTPayload } = {},
): Promise<{ status: number; body: T; headers: Headers }> {
  const res = await call(path, { ...options, token: await tokenFor(userId, options) });
  return { status: res.status, body: (await res.json()) as T, headers: res.headers };
}
