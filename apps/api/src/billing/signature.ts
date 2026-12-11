import { ApiError } from '../errors';

/**
 * Standard Webhooks, as Dodo Payments signs them (the old app verified with
 * the `standardwebhooks` package): headers webhook-id, webhook-timestamp and
 * webhook-signature, the last a space-separated list of `v1,<base64>`
 * HMAC-SHA256 signatures of `${id}.${timestamp}.${body}`.
 */

/** How far the timestamp may be from now, either way. */
export const TOLERANCE_SECONDS = 5 * 60;

export interface WebhookHeaders {
  id: string;
  timestamp: number;
}

function bytesOf(base64: string): Uint8Array | null {
  try {
    return Uint8Array.from(atob(base64), (ch) => ch.charCodeAt(0));
  } catch {
    return null;
  }
}

const refused = (code: string) => new ApiError(401, code, 'Webhook refused.');

/** Checks the signature and the timestamp. Answers the delivery's id and time. */
export async function verifyWebhook(
  key: Uint8Array,
  headers: Headers,
  body: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): Promise<WebhookHeaders> {
  const id = headers.get('webhook-id') ?? '';
  const stamp = headers.get('webhook-timestamp') ?? '';
  const signatures = headers.get('webhook-signature') ?? '';
  if (!id || id.length > 128 || !/^\d{1,12}$/.test(stamp) || !signatures) {
    throw refused('bad_signature');
  }
  const timestamp = Number(stamp);
  if (Math.abs(nowSeconds - timestamp) > TOLERANCE_SECONDS) throw refused('stale_webhook');
  const hmac = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, [
    'verify',
  ]);
  const signed = new TextEncoder().encode(`${id}.${stamp}.${body}`);
  for (const entry of signatures.split(' ').slice(0, 10)) {
    const [version, value] = entry.split(',');
    if (version !== 'v1' || !value) continue;
    const signature = bytesOf(value);
    // subtle.verify compares in constant time.
    if (signature && (await crypto.subtle.verify('HMAC', hmac, signature, signed))) {
      return { id, timestamp };
    }
  }
  throw refused('bad_signature');
}

/** Signs like Dodo does; for tests and the smoke test. */
export async function signWebhook(
  key: Uint8Array,
  id: string,
  timestamp: number,
  body: string,
): Promise<string> {
  const hmac = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
  ]);
  const mac = await crypto.subtle.sign(
    'HMAC',
    hmac,
    new TextEncoder().encode(`${id}.${timestamp}.${body}`),
  );
  return `v1,${btoa(String.fromCharCode(...new Uint8Array(mac)))}`;
}
