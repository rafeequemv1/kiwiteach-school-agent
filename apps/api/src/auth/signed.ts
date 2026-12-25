import { hmacHex, timingSafeEqual } from './crypto';

/**
 * Small signed values that carry their own data (`<json, base64url>.<mac>`), so
 * nothing has to be stored for them. The purpose is part of what is signed: a
 * value made for one use is refused for every other. Signed, not secret:
 * never put anything in them that the holder may not read.
 */

const encoder = new TextEncoder();

function toBase64url(text: string): string {
  let binary = '';
  for (const b of encoder.encode(text)) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64url(text: string): string {
  const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder().decode(Uint8Array.from(binary, (ch) => ch.charCodeAt(0)));
}

export async function signValue(secret: string, purpose: string, value: unknown): Promise<string> {
  const body = toBase64url(JSON.stringify(value));
  return `${body}.${await hmacHex(secret, `${purpose}:${body}`)}`;
}

/** The value, or null when it was not signed by us for this purpose. */
export async function readSigned(
  secret: string,
  purpose: string,
  signed: string,
): Promise<unknown> {
  const [body, mac, extra] = signed.split('.');
  if (!body || !mac || extra !== undefined) return null;
  if (!timingSafeEqual(mac, await hmacHex(secret, `${purpose}:${body}`))) return null;
  try {
    return JSON.parse(fromBase64url(body));
  } catch {
    return null;
  }
}
