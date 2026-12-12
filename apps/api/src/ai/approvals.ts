import { type WriteToolName, WriteToolName as WriteToolSchema } from '@kiwiteach/shared';
import * as z from 'zod';
import { ApiError } from '../errors';

/**
 * Approval cards for the agent's write tools, ported from the old app.
 *
 * The model must not change anything by itself: an argument like
 * `confirm: true` is something the model, or text planted in a question or a
 * test name, could set. So a write tool call does not run. The server signs a
 * token binding the teacher, school, chat, tool, exact arguments and an
 * expiry (HMAC-SHA256 with AUTH_SECRET) and shows a card; the change runs
 * only when the teacher presses Approve and the app sends the token back.
 * The key (one chat turn, tool and arguments) is recorded when it runs, so
 * each approval runs once.
 */

/** How long a card can be approved. */
export const APPROVAL_TTL_SECONDS = 15 * 60;

const Payload = z.object({
  v: z.literal(1),
  u: z.string(),
  s: z.string(),
  c: z.string(),
  t: WriteToolSchema,
  a: z.record(z.string(), z.unknown()),
  k: z.string().length(64),
  e: z.number().int(),
});
export type ApprovalPayload = z.infer<typeof Payload>;

/** JSON with sorted keys, so the same arguments always sign and hash the same. */
export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`).join(',')}}`;
}

const encoder = new TextEncoder();

function b64url(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64url(text: string): Uint8Array<ArrayBuffer> {
  const s = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

function hmacKey(secret: string) {
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(`ai-approval:${secret}`),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** The key of one approval: the chat turn, the tool and its exact arguments. */
export function approvalKey(
  chatId: string,
  turnId: string,
  tool: WriteToolName,
  args: Record<string, unknown>,
): Promise<string> {
  return sha256Hex(`${chatId}|${turnId}|${tool}|${stableStringify(args)}`);
}

export async function signApproval(
  secret: string,
  p: {
    userId: string;
    schoolId: string;
    chatId: string;
    tool: WriteToolName;
    args: Record<string, unknown>;
    key: string;
  },
  at = Math.floor(Date.now() / 1000),
): Promise<{ token: string; expiresAt: number }> {
  const expiresAt = at + APPROVAL_TTL_SECONDS;
  const payload: ApprovalPayload = {
    v: 1,
    u: p.userId,
    s: p.schoolId,
    c: p.chatId,
    t: p.tool,
    a: p.args,
    k: p.key,
    e: expiresAt,
  };
  const body = b64url(encoder.encode(stableStringify(payload)));
  const mac = await crypto.subtle.sign('HMAC', await hmacKey(secret), encoder.encode(body));
  return { token: `${body}.${b64url(new Uint8Array(mac))}`, expiresAt };
}

const invalid = () =>
  new ApiError(400, 'approval_invalid', 'This approval is not valid. Ask the assistant again.');

/**
 * The approved call, if the token is genuine, unexpired and was made for this
 * teacher, school and chat. Throws otherwise.
 */
export async function verifyApproval(
  secret: string,
  token: string,
  expect: { userId: string; schoolId: string; chatId: string },
  at = Math.floor(Date.now() / 1000),
): Promise<ApprovalPayload> {
  const [body, mac, extra] = token.split('.');
  if (!body || !mac || extra !== undefined) throw invalid();
  let ok = false;
  try {
    ok = await crypto.subtle.verify(
      'HMAC',
      await hmacKey(secret),
      fromB64url(mac),
      encoder.encode(body),
    );
  } catch {
    throw invalid();
  }
  if (!ok) throw invalid();
  let payload: ApprovalPayload;
  try {
    payload = Payload.parse(JSON.parse(new TextDecoder().decode(fromB64url(body))));
  } catch {
    throw invalid();
  }
  if (payload.u !== expect.userId || payload.s !== expect.schoolId || payload.c !== expect.chatId) {
    throw invalid();
  }
  if (at > payload.e) {
    throw new ApiError(
      410,
      'approval_expired',
      'This approval has expired. Ask the assistant again.',
    );
  }
  return payload;
}
