import {
  BLOG_IMAGE_MAX_BYTES,
  BLOG_IMAGE_PATH,
  BLOG_IMAGE_TYPES,
  BlogImageResponse,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import type { AppEnv } from '../env';
import { ApiError, errorResponse } from '../errors';
import { asPlatform } from '../lib/tenant';

/**
 * Blog images (decision 0022): a PNG, JPEG or WebP of at most 2 MB, sent as
 * the request body by an operator. The file's first bytes must match its
 * type. It is stored in the public blog-images bucket and served by
 * routes/static.ts at /files/blog-images/... (never as a page: no scripts).
 */

const EXTENSION: Record<(typeof BLOG_IMAGE_TYPES)[number], string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

const TOO_BIG = () => new ApiError(413, 'blog_image_size', 'Use an image under 2 MB.');

/** The type the file's own bytes say it is. */
export function sniffImage(bytes: Uint8Array): (typeof BLOG_IMAGE_TYPES)[number] | null {
  const starts = (sig: number[], at = 0) => sig.every((b, i) => bytes[at + i] === b);
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  if (starts([0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) return 'image/webp';
  return null;
}

export const blogImageRoutes = new Hono<AppEnv>().put(
  BLOG_IMAGE_PATH,
  // Exempt from the app-wide 64 KB limit (app.ts); this is the image's own.
  bodyLimit({ maxSize: BLOG_IMAGE_MAX_BYTES, onError: (c) => errorResponse(c, TOO_BIG()) }),
  async (c) => {
    const type = c.req.header('content-type')?.split(';')[0]?.trim() ?? '';
    if (!(BLOG_IMAGE_TYPES as readonly string[]).includes(type)) {
      throw new ApiError(415, 'blog_image_type', 'Use a PNG, JPEG or WebP image.');
    }
    if (Number(c.req.header('content-length') ?? 0) > BLOG_IMAGE_MAX_BYTES) throw TOO_BIG();
    const url = await asPlatform(c, ['operator'], async () => {
      const bytes = new Uint8Array(await c.req.arrayBuffer());
      if (bytes.byteLength === 0 || bytes.byteLength > BLOG_IMAGE_MAX_BYTES) throw TOO_BIG();
      const sniffed = sniffImage(bytes);
      if (sniffed !== type) {
        throw new ApiError(415, 'blog_image_type', 'Use a PNG, JPEG or WebP image.');
      }
      const path = `posts/${crypto.randomUUID()}.${EXTENSION[sniffed]}`;
      await c.env.FILES.put(`blog-images/${path}`, bytes, {
        httpMetadata: { contentType: sniffed },
      });
      return `/files/blog-images/${path}`;
    });
    return c.json(BlogImageResponse.parse({ url }));
  },
);
