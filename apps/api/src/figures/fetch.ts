import { FIGURE_IMPORT_MAX_BYTES, type FigureIssueReason } from '@kiwiteach/shared';
import { ApiError } from '../errors';
import { assertPublicHost, checkMcpUrl, type Resolver } from '../mcp/url-guard';

/**
 * Fetching one outside image safely: https only, a public host (the MCP
 * client's SSRF guard, names resolved and checked too), redirects followed
 * by hand and each hop checked again, a time limit, at most
 * FIGURE_IMPORT_MAX_BYTES, an image content type and bytes that really are
 * a PNG, JPEG, WebP, GIF or SVG.
 */

export interface FetchDeps {
  fetcher: typeof fetch;
  resolve: Resolver;
  timeoutMs?: number;
}

export type Fetched =
  | { ok: true; bytes: Uint8Array; type: ImageType }
  | { ok: false; reason: FigureIssueReason; detail: string | null };

export type ImageType = 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif' | 'image/svg+xml';

export const EXTENSIONS: Record<ImageType, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
};

const MAX_HOPS = 3;
const fail = (reason: FigureIssueReason, detail: string | null = null): Fetched => ({
  ok: false,
  reason,
  detail: detail?.slice(0, 300) ?? null,
});

/** The image type the bytes are, or null. */
export function sniffFigure(b: Uint8Array): ImageType | null {
  const starts = (sig: number[], at = 0) => sig.every((x, i) => b[at + i] === x);
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  if (starts([0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) return 'image/webp';
  if (starts([0x47, 0x49, 0x46, 0x38])) return 'image/gif';
  const head = new TextDecoder().decode(b.subarray(0, 1024)).trimStart().toLowerCase();
  if ((head.startsWith('<?xml') || head.startsWith('<svg')) && head.includes('<svg')) {
    return 'image/svg+xml';
  }
  return null;
}

/** The body, or null when it is larger than `max`. */
async function readCapped(res: Response, max: number): Promise<Uint8Array | null> {
  if (!res.body) return new Uint8Array();
  const reader = res.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      return null;
    }
    parts.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.byteLength;
  }
  return out;
}

export async function fetchImage(raw: string, deps: FetchDeps): Promise<Fetched> {
  if (/^http:\/\//i.test(raw)) return fail('not_https');
  let current = raw;
  for (let hop = 0; hop <= MAX_HOPS; hop++) {
    let url: URL;
    try {
      url = checkMcpUrl(current);
      await assertPublicHost(url, deps.resolve);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'mcp_unreachable') {
        return fail('unreachable', 'DNS lookup failed');
      }
      if (/^http:\/\//i.test(current)) return fail('not_https', 'redirected to http');
      return fail('blocked', err instanceof Error ? err.message : null);
    }
    let res: Response;
    try {
      res = await deps.fetcher(url.toString(), {
        redirect: 'manual',
        headers: { accept: 'image/*' },
        signal: AbortSignal.timeout(deps.timeoutMs ?? 10_000),
      });
    } catch (err) {
      return fail('unreachable', err instanceof Error ? err.message : null);
    }
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      await res.body?.cancel();
      if (!location) return fail('http_error', `HTTP ${res.status} without a location`);
      current = new URL(location, url).toString();
      continue;
    }
    if (!res.ok) {
      await res.body?.cancel();
      return fail('http_error', `HTTP ${res.status}`);
    }
    const type = (res.headers.get('content-type') ?? '').split(';')[0]?.trim().toLowerCase() ?? '';
    if (!type.startsWith('image/')) {
      await res.body?.cancel();
      return fail('not_image', type || 'no content type');
    }
    if (Number(res.headers.get('content-length') ?? 0) > FIGURE_IMPORT_MAX_BYTES) {
      await res.body?.cancel();
      return fail('too_big', `${res.headers.get('content-length')} bytes`);
    }
    const bytes = await readCapped(res, FIGURE_IMPORT_MAX_BYTES);
    if (!bytes) return fail('too_big', `over ${FIGURE_IMPORT_MAX_BYTES} bytes`);
    const sniffed = sniffFigure(bytes);
    if (!sniffed) return fail('not_image', `${type}, unreadable image`);
    return { ok: true, bytes, type: sniffed };
  }
  return fail('redirects', `more than ${MAX_HOPS} redirects`);
}
