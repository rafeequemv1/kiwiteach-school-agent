/**
 * Encrypts MCP bearer tokens at rest. The key is derived from AUTH_SECRET
 * with HKDF-SHA-256 (its own label, so it is never the same key as the
 * approval or cookie signatures), and each token is sealed with AES-256-GCM
 * under a random IV and bound to its owner and server row (additional data),
 * so a sealed token copied to another row or teacher does not open.
 */

const encoder = new TextEncoder();
const VERSION = 'v1';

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

const keys = new Map<string, Promise<CryptoKey>>();

function keyFor(secret: string): Promise<CryptoKey> {
  let key = keys.get(secret);
  if (!key) {
    key = crypto.subtle
      .importKey('raw', encoder.encode(secret), 'HKDF', false, ['deriveKey'])
      .then((base) =>
        crypto.subtle.deriveKey(
          {
            name: 'HKDF',
            hash: 'SHA-256',
            salt: encoder.encode('kiwiteach'),
            info: encoder.encode('mcp-token:v1'),
          },
          base,
          { name: 'AES-GCM', length: 256 },
          false,
          ['encrypt', 'decrypt'],
        ),
      );
    keys.set(secret, key);
  }
  return key;
}

/** Who a sealed token belongs to: it opens only for the same owner and row. */
export interface SecretOwner {
  userId: string;
  schoolId: string;
  serverId: string;
}

const aad = (o: SecretOwner) => encoder.encode(`mcp|${o.userId}|${o.schoolId}|${o.serverId}`);

export async function sealSecret(secret: string, owner: SecretOwner, plain: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const sealed = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: aad(owner) },
    await keyFor(secret),
    encoder.encode(plain),
  );
  return `${VERSION}.${b64url(iv)}.${b64url(new Uint8Array(sealed))}`;
}

/** The token, or null if it does not open (wrong key, owner or row, or tampered). */
export async function openSecret(
  secret: string,
  owner: SecretOwner,
  sealed: string,
): Promise<string | null> {
  const [version, iv, body, extra] = sealed.split('.');
  if (version !== VERSION || !iv || !body || extra !== undefined) return null;
  try {
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromB64url(iv), additionalData: aad(owner) },
      await keyFor(secret),
      fromB64url(body),
    );
    return new TextDecoder().decode(plain);
  } catch {
    return null;
  }
}
