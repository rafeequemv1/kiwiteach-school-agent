import { describe, expect, it } from 'vitest';
import { callAs, seed } from './support';

interface Me {
  user: { id: string; email: string; displayName: string | null };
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
