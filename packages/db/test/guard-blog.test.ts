import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import { createDb } from '../src';
import { type Seed, seedSchools } from './helpers';

/** Blog posts: operators write them, anyone reads the published ones, nobody else sees drafts. */
let s: Seed;

beforeAll(async () => {
  s = await seedSchools();
  await env.DB.batch([
    env.DB.prepare(
      "insert into blog_posts (id, slug, title, status, published_at) values ('p1', 'live', 'Live', 'published', 1)",
    ),
    env.DB.prepare("insert into blog_posts (id, slug, title) values ('p2', 'draft', 'Draft')"),
  ]);
});

describe('blog rules', () => {
  it('lets anyone read published or scheduled posts, and only those', async () => {
    const db = createDb(env.DB, { userId: 'visitor' }).query;
    const live = await db
      .selectFrom('blog_posts')
      .select('slug')
      .where('status', 'in', ['published', 'scheduled'])
      .execute();
    expect(live.map((r) => r.slug)).toEqual(['live']);
    const one = await db
      .selectFrom('blog_posts')
      .select('slug')
      .where('status', '=', 'published')
      .execute();
    expect(one).toHaveLength(1);
    for (const query of [
      db.selectFrom('blog_posts').select('slug'),
      db.selectFrom('blog_posts').select('slug').where('status', '=', 'draft'),
      db.selectFrom('blog_posts').select('slug').where('status', 'in', ['published', 'draft']),
      db.selectFrom('blog_posts').select('slug').where('status', '!=', 'draft'),
    ]) {
      await expect(query.execute()).rejects.toThrow();
    }
  });

  it('keeps writes to operators', async () => {
    const owner = createDb(env.DB, { userId: s.users.aOwner, schoolId: s.schoolA }).query;
    await expect(
      owner.insertInto('blog_posts').values({ id: 'x', slug: 'x', title: 'X' }).execute(),
    ).rejects.toThrow();
    await expect(
      owner
        .updateTable('blog_posts')
        .set({ title: 'Mine' })
        .where('status', '=', 'published')
        .execute(),
    ).rejects.toThrow();
    const operator = createDb(env.DB, { userId: s.users.aOwner, platform: ['operator'] }).query;
    await operator.insertInto('blog_posts').values({ id: 'p3', slug: 'new', title: 'N' }).execute();
    const all = await operator.selectFrom('blog_posts').select('id').execute();
    expect(all).toHaveLength(3);
    const reviewer = createDb(env.DB, { userId: s.users.aOwner, platform: ['reviewer'] }).query;
    await expect(reviewer.selectFrom('blog_posts').select('id').execute()).rejects.toThrow();
  });

  it('refuses a second post with the same slug', async () => {
    const operator = createDb(env.DB, { userId: s.users.aOwner, platform: ['operator'] }).query;
    await expect(
      operator.insertInto('blog_posts').values({ id: 'p4', slug: 'live', title: 'Copy' }).execute(),
    ).rejects.toThrow();
  });
});
