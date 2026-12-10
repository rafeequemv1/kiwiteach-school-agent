import { env } from 'cloudflare:workers';

export interface Seed {
  schoolA: string;
  schoolB: string;
  users: Record<
    'aOwner' | 'aTeacher' | 'aStudent' | 'bOwner' | 'bTeacher' | 'bStudent' | 'both' | 'outsider',
    string
  >;
  members: { a: string[]; b: string[] };
}

/** Two schools with staff and students, written directly (no guard), like a migration would. */
export async function seedSchools(db: D1Database = env.DB): Promise<Seed> {
  const id = () => crypto.randomUUID();
  const users = {
    aOwner: id(),
    aTeacher: id(),
    aStudent: id(),
    bOwner: id(),
    bTeacher: id(),
    bStudent: id(),
    both: id(),
    outsider: id(),
  };
  const schoolA = id();
  const schoolB = id();
  const membership = [
    [schoolA, users.aOwner, 'owner'],
    [schoolA, users.aTeacher, 'teacher'],
    [schoolA, users.aStudent, 'student'],
    [schoolA, users.both, 'teacher'],
    [schoolB, users.bOwner, 'owner'],
    [schoolB, users.bTeacher, 'teacher'],
    [schoolB, users.bStudent, 'student'],
    [schoolB, users.both, 'student'],
  ] as const;
  await db.batch([
    ...Object.entries(users).map(([name, userId]) =>
      db
        .prepare('insert into users (id, email, display_name) values (?, ?, ?)')
        .bind(userId, `${name.toLowerCase()}-${userId.slice(0, 8)}@example.test`, name),
    ),
    db
      .prepare('insert into schools (id, name, slug, created_by) values (?, ?, ?, ?), (?, ?, ?, ?)')
      .bind(
        schoolA,
        'Alpha School',
        `alpha-${schoolA.slice(0, 8)}`,
        users.aOwner,
        schoolB,
        'Beta School',
        `beta-${schoolB.slice(0, 8)}`,
        users.bOwner,
      ),
    ...membership.map(([school, user, role]) =>
      db
        .prepare('insert into memberships (school_id, user_id, role) values (?, ?, ?)')
        .bind(school, user, role),
    ),
    db.prepare('insert into ai_budgets (school_id) values (?), (?)').bind(schoolA, schoolB),
  ]);
  return {
    schoolA,
    schoolB,
    users,
    members: {
      a: membership.filter(([s]) => s === schoolA).map(([, u]) => u),
      b: membership.filter(([s]) => s === schoolB).map(([, u]) => u),
    },
  };
}
