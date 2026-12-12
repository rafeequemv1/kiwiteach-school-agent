import { createExecutionContext, waitOnExecutionContext } from 'cloudflare:test';
import { env, exports } from 'cloudflare:workers';
import { seedSchools } from '@kiwiteach/db/testing';
import { app } from '../src/app';
import { randomToken, sha256Hex } from '../src/auth/crypto';
import type { Bindings } from '../src/env';
import { TEST_ORIGIN } from './constants';

export { TEST_ORIGIN };

/** Two schools with staff and students; one set per test file. */
export const seed = await seedSchools(env.DB);

export interface ErrorJson {
  error: { code: string; message: string; requestId?: string; details?: Record<string, string[]> };
}

export const sessionCookie = (token: string) => `__Host-kt_session=${token}`;

const tokens = new Map<string, string>();

/** A signed-in session for `userId`, creating the user if needed. */
export async function sessionFor(
  userId: string,
  expiresIn = 3600,
  refreshedAgo = 0,
): Promise<string> {
  const cached = tokens.get(userId);
  if (cached && expiresIn === 3600 && refreshedAgo === 0) return cached;
  const token = randomToken();
  const now = Math.floor(Date.now() / 1000);
  await env.DB.batch([
    env.DB.prepare('insert or ignore into users (id, email) values (?, ?)').bind(
      userId,
      `user-${userId}@example.test`,
    ),
    env.DB.prepare(
      'insert into sessions (token_hash, user_id, refreshed_at, expires_at) values (?, ?, ?, ?)',
    ).bind(await sha256Hex(token), userId, now - refreshedAgo, now + expiresIn),
  ]);
  if (expiresIn === 3600 && refreshedAgo === 0) tokens.set(userId, token);
  return token;
}

export interface CallOptions {
  method?: string;
  /** Session token to send as the cookie. */
  session?: string;
  /** Sent as JSON; a string is sent as-is, for malformed-body tests. */
  body?: unknown;
  headers?: Record<string, string>;
  /** The Origin header. Defaults to the app's own origin for non-GET requests. */
  origin?: string | null;
}

export function buildRequest(path: string, options: CallOptions = {}): Request {
  const method = options.method ?? 'GET';
  const headers = new Headers(options.headers);
  if (options.session) headers.set('cookie', sessionCookie(options.session));
  const origin =
    options.origin === undefined ? (method === 'GET' ? null : TEST_ORIGIN) : options.origin;
  if (origin) headers.set('origin', origin);
  let body: string | undefined;
  if (options.body !== undefined) {
    headers.set('content-type', 'application/json');
    body = typeof options.body === 'string' ? options.body : JSON.stringify(options.body);
  }
  return new Request(`${TEST_ORIGIN}${path}`, { method, headers, body, redirect: 'manual' });
}

/** Calls the Worker through its real entry point, like a browser would. */
export function call(path: string, options: CallOptions = {}): Promise<Response> {
  return exports.default.fetch(buildRequest(path, options));
}

/** Calls as `userId` (signed in) and parses the JSON reply. */
export async function callAs<T = unknown>(
  userId: string,
  path: string,
  options: Omit<CallOptions, 'session'> = {},
): Promise<{ status: number; body: T; headers: Headers }> {
  const res = await call(path, { ...options, session: await sessionFor(userId) });
  return { status: res.status, body: (await res.json()) as T, headers: res.headers };
}

/** Calls the app with some bindings swapped out (fakes for email, rate limits, settings). */
export async function callWith(
  overrides: Partial<Bindings>,
  path: string,
  options: CallOptions = {},
): Promise<Response> {
  const ctx = createExecutionContext();
  const res = await app.fetch(buildRequest(path, options), { ...env, ...overrides }, ctx);
  await waitOnExecutionContext(ctx);
  return res;
}

/** The value of a cookie set by a response, or undefined. '' means it was cleared. */
export function setCookie(res: Response, name: string): string | undefined {
  for (const line of res.headers.getSetCookie()) {
    const [pair] = line.split(';');
    const [key, ...value] = (pair ?? '').split('=');
    if (key?.trim() === name) return value.join('=');
  }
  return undefined;
}

/**
 * Puts a school on a plan by hand (as an operator would), for tests that add
 * more people or use more features than the default plan allows.
 */
export function onPlan(schoolId: string, plan = 'enterprise') {
  return env.DB.prepare(
    "insert or replace into school_plans (school_id, plan_key, source) values (?, ?, 'operator')",
  )
    .bind(schoolId, plan)
    .run();
}
