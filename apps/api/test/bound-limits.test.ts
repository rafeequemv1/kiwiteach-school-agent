import { env } from 'cloudflare:workers';
import { budgetMonth } from '@kiwiteach/db';
import type { AdminSchoolsResponse } from '@kiwiteach/shared';
import { describe, expect, it } from 'vitest';
import type * as z from 'zod';
import { callAs, sessionFor } from './support';

/** D1 binds at most 100 values per statement; long id lists must be split. */

describe('queries over more than 100 ids', () => {
  it('lists 100 schools with their spend for operators (100 ids + the month)', async () => {
    const operator = crypto.randomUUID();
    await sessionFor(operator);
    await env.DB.prepare("insert into platform_roles (user_id, role) values (?, 'operator')")
      .bind(operator)
      .run();
    const month = budgetMonth();
    const statements: D1PreparedStatement[] = [];
    // A person can create at most 10 schools, so each school gets its own creator.
    for (let i = 0; i < 105; i++) {
      const creator = crypto.randomUUID();
      const school = crypto.randomUUID();
      statements.push(
        env.DB.prepare('insert into users (id, email) values (?, ?)').bind(
          creator,
          `bulk-${i}@example.test`,
        ),
        env.DB.prepare('insert into schools (id, name, slug, created_by) values (?, ?, ?, ?)').bind(
          school,
          `Bulk ${i}`,
          `bulk-${i}-${school.slice(0, 6)}`,
          creator,
        ),
        env.DB.prepare(
          "insert into memberships (school_id, user_id, role) values (?, ?, 'owner')",
        ).bind(school, creator),
        env.DB.prepare(
          'insert into ai_spend (school_id, month, spent_micros) values (?, ?, ?)',
        ).bind(school, month, 1000 + i),
      );
    }
    await env.DB.batch(statements);
    const res = await callAs<z.infer<typeof AdminSchoolsResponse>>(operator, '/api/admin/schools');
    expect(res.status).toBe(200);
    expect(res.body.schools).toHaveLength(100);
    const bulk = res.body.schools.filter((s) => s.name.startsWith('Bulk '));
    expect(bulk.length).toBeGreaterThan(90);
    for (const s of bulk) {
      expect(s.members).toBe(1);
      expect(s.spentMicros).toBeGreaterThanOrEqual(1000);
    }
  });
});
