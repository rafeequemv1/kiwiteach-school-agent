import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { constraintOf, createDb } from '../src';
import { seedSchools } from './helpers';

async function newUser(): Promise<string> {
  const id = crypto.randomUUID();
  await env.DB.prepare('insert into users (id, email) values (?, ?)')
    .bind(id, `${id}@example.test`)
    .run();
  return id;
}

function insertSchool(userId: string, slug: string) {
  const id = crypto.randomUUID();
  return createDb(env.DB, { userId, schoolId: id })
    .query.insertInto('schools')
    .values({ id, name: 'Test School', slug, created_by: userId })
    .execute();
}

async function errorOf(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (err) {
    return err;
  }
  throw new Error('expected a failure');
}

describe('database rules', () => {
  it('rejects malformed slugs, matching the contract', async () => {
    const userId = await newUser();
    for (const slug of ['ab', '-abc', 'abc-', 'ABC', 'a b c', 'abc_d', 'x'.repeat(49)]) {
      const err = await errorOf(insertSchool(userId, slug));
      expect(constraintOf(err)?.kind, slug).toBe('check');
    }
    await insertSchool(userId, 'st-marys-2');
  });

  it('reports a taken slug as a unique violation', async () => {
    const userId = await newUser();
    await insertSchool(userId, 'taken-slug');
    const err = await errorOf(insertSchool(userId, 'taken-slug'));
    expect(constraintOf(err)).toEqual({ kind: 'unique', detail: 'schools.slug' });
  });

  it('caps a person at 10 schools, even when requests race', async () => {
    const userId = await newUser();
    const results = await Promise.allSettled(
      Array.from({ length: 14 }, (_, i) => insertSchool(userId, `race-${i}-${userId.slice(0, 8)}`)),
    );
    const failed = results.filter((r) => r.status === 'rejected');
    expect(results.length - failed.length).toBe(10);
    for (const f of failed) {
      expect(constraintOf((f as PromiseRejectedResult).reason)).toEqual({
        kind: 'raised',
        detail: 'school_limit',
      });
    }
  });

  it('runs a batch atomically', async () => {
    const s = await seedSchools();
    const db = createDb(env.DB, { userId: s.users.aOwner, schoolId: s.schoolA });
    const before = await env.DB.prepare('select count(*) as n from audit_log').first<{
      n: number;
    }>();
    await expect(
      db.batch([
        db.query.insertInto('audit_log').values({ school_id: s.schoolA, action: 'first' }),
        db.query.insertInto('audit_log').values({ school_id: s.schoolA, action: '' }), // check fails
      ]),
    ).rejects.toThrow(/CHECK/);
    const after = await env.DB.prepare('select count(*) as n from audit_log').first<{
      n: number;
    }>();
    expect(after?.n).toBe(before?.n);
  });
});
