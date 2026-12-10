import { describe, expect, it } from 'vitest';
import { callAs, seed } from './support';

interface Me {
  user: { id: string; email: string; displayName: string | null; accountType: string | null };
  schools: { id: string; role: string; name: string }[];
}

describe('GET /api/me', () => {
  it('returns the user and only their active schools, with their role in each', async () => {
    const { status, body } = await callAs<Me>(seed.users.both, '/api/me');
    expect(status).toBe(200);
    expect(body.user.id).toBe(seed.users.both);
    expect(body.schools.map((s) => [s.id, s.role]).sort()).toEqual(
      [
        [seed.schoolA, 'teacher'],
        [seed.schoolB, 'student'],
      ].sort(),
    );
  });

  it('shows an outsider no schools', async () => {
    const { body } = await callAs<Me>(seed.users.outsider, '/api/me');
    expect(body.schools).toEqual([]);
  });
});

describe('PATCH /api/me/account-type', () => {
  it('saves student or teacher on the signed-in user only', async () => {
    const before = await callAs<Me>(seed.users.outsider, '/api/me');
    expect(before.body.user.accountType).toBeNull();
    const put = await callAs(seed.users.outsider, '/api/me/account-type', {
      method: 'PATCH',
      body: { accountType: 'teacher' },
    });
    expect(put.status).toBe(200);
    const after = await callAs<Me>(seed.users.outsider, '/api/me');
    expect(after.body.user.accountType).toBe('teacher');
    const other = await callAs<Me>(seed.users.both, '/api/me');
    expect(other.body.user.accountType).toBeNull();
  });

  it('refuses anything but student or teacher', async () => {
    for (const body of [{ accountType: 'admin' }, { accountType: 'student', extra: 1 }, {}]) {
      const res = await callAs(seed.users.outsider, '/api/me/account-type', {
        method: 'PATCH',
        body,
      });
      expect(res.status).toBe(400);
    }
  });
});
