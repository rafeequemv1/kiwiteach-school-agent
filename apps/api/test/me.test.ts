import type { MeResponse } from '@kiwiteach/shared';
import { describe, expect, it } from 'vitest';
import type * as z from 'zod';
import { callAs, seed } from './support';

type Me = z.infer<typeof MeResponse>;

describe('GET /api/me', () => {
  it('creates the profile on first call, cleaning the name from the token', async () => {
    const id = crypto.randomUUID();
    const claims = {
      email: 'New.Teacher@Example.test',
      user_metadata: { full_name: '  Asha\u0007 Rao ' },
    };
    const { status, body } = await callAs<Me>(id, '/api/me', { claims });
    expect(status).toBe(200);
    expect(body).toEqual({
      user: { id, email: 'new.teacher@example.test', displayName: 'Asha Rao' },
      schools: [],
    });
  });

  it('follows email changes but keeps the display name already set', async () => {
    const id = crypto.randomUUID();
    const first = { email: 'first@example.test', user_metadata: { full_name: 'First Name' } };
    const second = { email: 'second@example.test', user_metadata: { full_name: 'Other Name' } };
    await callAs<Me>(id, '/api/me', { claims: first });
    const { body } = await callAs<Me>(id, '/api/me', { claims: second });
    expect(body.user).toEqual({ id, email: 'second@example.test', displayName: 'First Name' });
  });

  it('lists each school the user belongs to, with their role there', async () => {
    const { body } = await callAs<Me>(seed.users.both, '/api/me');
    expect(body.schools.map((s) => [s.id, s.role])).toEqual([
      [seed.schoolA, 'teacher'],
      [seed.schoolB, 'student'],
    ]);
  });
});
