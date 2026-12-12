import { env, exports } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  call,
  callAs,
  type ErrorJson,
  seed,
  sessionCookie,
  sessionFor,
  TEST_ORIGIN,
} from './support';

/** Operators write blog posts; nobody else can, and drafts never reach visitors. */

const operator = seed.users.outsider;
const owner = seed.users.aOwner;

type Post = {
  id: string;
  slug: string;
  status: string;
  publishedAt: number | null;
  title: string;
  tags: string[];
};
type One = { post: Post };

beforeAll(async () => {
  await env.DB.prepare(`insert into platform_roles (user_id, role) values (?, 'operator')`)
    .bind(operator)
    .run();
});

const draft = (slug: string, extra: Record<string, unknown> = {}) => ({
  slug,
  title: `Post ${slug}`,
  excerpt: 'A short summary.',
  body: '## Hello\n\nThis body is long enough to publish, surely.',
  tags: ['neet'],
  ...extra,
});

async function create(slug: string, extra: Record<string, unknown> = {}) {
  const res = await callAs<One>(operator, '/api/admin/blog', {
    method: 'POST',
    body: draft(slug, extra),
  });
  expect(res.status).toBe(200);
  return res.body.post;
}

describe('blog admin', () => {
  it('lets only operators write or list posts (403 for school owners)', async () => {
    const post = await create('operators-only');
    const attempts: [string, string, unknown?][] = [
      ['GET', '/api/admin/blog'],
      ['GET', `/api/admin/blog/${post.id}`],
      ['GET', '/api/admin/blog/slug-check?slug=x'],
      ['POST', '/api/admin/blog', draft('sneaky')],
      ['PATCH', `/api/admin/blog/${post.id}`, draft('operators-only')],
      ['POST', `/api/admin/blog/${post.id}/publish`, {}],
      ['POST', `/api/admin/blog/${post.id}/unpublish`],
      ['DELETE', `/api/admin/blog/${post.id}`],
    ];
    for (const [method, path, body] of attempts) {
      const res = await callAs<ErrorJson>(owner, path, { method, body });
      expect(res.status, `${method} ${path}`).toBe(403);
    }
    const image = await call('/api/admin/blog/images', {
      method: 'PUT',
      session: await sessionFor(owner),
      headers: { 'content-type': 'image/png' },
    });
    expect(image.status).toBe(403);
    expect((await call('/api/admin/blog')).status).toBe(401);
  });

  it('keeps slugs unique and says which are free', async () => {
    const post = await create('unique-slug');
    const again = await callAs<ErrorJson>(operator, '/api/admin/blog', {
      method: 'POST',
      body: draft('unique-slug'),
    });
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('slug_taken');
    const other = await create('other-slug');
    const clash = await callAs<ErrorJson>(operator, `/api/admin/blog/${other.id}`, {
      method: 'PATCH',
      body: draft('unique-slug'),
    });
    expect(clash.status).toBe(409);
    type Check = { available: boolean; valid: boolean };
    const taken = await callAs<Check>(operator, '/api/admin/blog/slug-check?slug=unique-slug');
    expect(taken.body).toEqual({ available: false, valid: true });
    const own = await callAs<Check>(
      operator,
      `/api/admin/blog/slug-check?slug=unique-slug&postId=${post.id}`,
    );
    expect(own.body.available).toBe(true);
    const bad = await callAs<Check>(operator, '/api/admin/blog/slug-check?slug=Bad%20Slug!');
    expect(bad.body).toEqual({ available: false, valid: false });
    const invalid = await callAs<ErrorJson>(operator, '/api/admin/blog', {
      method: 'POST',
      body: draft('no--good'),
    });
    expect(invalid.status).toBe(400);
  });

  it('publishes, schedules, unpublishes and filters by status', async () => {
    const post = await create('lifecycle');
    expect(post.status).toBe('draft');
    const later = Math.floor(Date.now() / 1000) + 86_400;
    const scheduled = await callAs<One>(operator, `/api/admin/blog/${post.id}/publish`, {
      method: 'POST',
      body: { publishAt: later },
    });
    expect(scheduled.body.post).toMatchObject({ status: 'scheduled', publishedAt: later });
    const list = await callAs<{ posts: Post[] }>(operator, '/api/admin/blog?status=scheduled');
    expect(list.body.posts.map((p) => p.slug)).toContain('lifecycle');
    expect((await call('/api/public/blog/lifecycle')).status).toBe(404);

    const now = await callAs<One>(operator, `/api/admin/blog/${post.id}/publish`, {
      method: 'POST',
      body: {},
    });
    expect(now.body.post.status).toBe('published');
    expect((await call('/api/public/blog/lifecycle')).status).toBe(200);

    const down = await callAs<One>(operator, `/api/admin/blog/${post.id}/unpublish`, {
      method: 'POST',
    });
    expect(down.body.post).toMatchObject({ status: 'draft', publishedAt: null });
    expect((await call('/api/public/blog/lifecycle')).status).toBe(404);
    const drafts = await callAs<{ posts: Post[] }>(operator, '/api/admin/blog?status=draft');
    expect(drafts.body.posts.every((p) => p.status === 'draft')).toBe(true);
  });

  it('refuses to publish an empty post and deletes posts', async () => {
    const empty = await create('empty-one', { body: '' });
    const res = await callAs<ErrorJson>(operator, `/api/admin/blog/${empty.id}/publish`, {
      method: 'POST',
      body: {},
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('post_too_short');
    const del = await callAs(operator, `/api/admin/blog/${empty.id}`, { method: 'DELETE' });
    expect(del.status).toBe(200);
    const gone = await callAs<ErrorJson>(operator, `/api/admin/blog/${empty.id}`);
    expect(gone.body.error.code).toBe('post_not_found');
  });

  it('stores checked images in the public blog bucket', async () => {
    const session = await sessionFor(operator);
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
    expect((await fetchUpload(session, new Uint8Array(), 'image/png')).status).toBe(413);
    const ok = await fetchUpload(session, png, 'image/png');
    expect(ok.status).toBe(200);
    const { url } = (await ok.json()) as { url: string };
    expect(url).toMatch(/^\/files\/blog-images\/posts\/[0-9a-f-]+\.png$/);
    const served = await call(url);
    expect(served.status).toBe(200);
    expect(served.headers.get('content-type')).toBe('image/png');

    const lying = await fetchUpload(
      session,
      new TextEncoder().encode('<svg onload=x>'),
      'image/png',
    );
    expect(lying.status).toBe(415);
    const svg = await fetchUpload(session, new TextEncoder().encode('<svg/>'), 'image/svg+xml');
    expect(svg.status).toBe(415);
    const big = await fetchUpload(session, new Uint8Array(2 * 1024 * 1024 + 1), 'image/png');
    expect(big.status).toBe(413);
  });
});

function fetchUpload(session: string, bytes: Uint8Array, type: string) {
  return exports.default.fetch(
    new Request(`${TEST_ORIGIN}/api/admin/blog/images`, {
      method: 'PUT',
      headers: { 'content-type': type, cookie: sessionCookie(session), origin: TEST_ORIGIN },
      body: bytes,
    }),
  );
}
