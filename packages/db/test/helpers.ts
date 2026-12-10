import { randomBytes, randomUUID } from 'node:crypto';
import pg from 'pg';
import { migrate, setWorkerPassword } from '../src/migrate';

export const ADMIN_URL =
  process.env.TEST_DATABASE_ADMIN_URL ?? 'postgres://postgres:postgres@localhost:54329/postgres';
const WORKER_PASSWORD = process.env.KT_WORKER_PASSWORD ?? 'kt_worker_dev_pw';

export interface TestDatabase {
  name: string;
  adminUrl: string;
  workerUrl: string;
  drop(): Promise<void>;
}

function urlFor(base: string, database: string, user?: string, password?: string): string {
  const url = new URL(base);
  url.pathname = `/${database}`;
  if (user) url.username = user;
  if (password) url.password = password;
  return url.toString();
}

async function adminQuery(url: string, text: string): Promise<void> {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    await client.query(text);
  } finally {
    await client.end();
  }
}

/** A fresh, fully migrated database for one test file. */
export async function createTestDatabase(): Promise<TestDatabase> {
  const name = `kt_test_${randomBytes(5).toString('hex')}`;
  await adminQuery(ADMIN_URL, `create database ${name}`);
  const adminUrl = urlFor(ADMIN_URL, name);
  await migrate(adminUrl);
  await setWorkerPassword(adminUrl, WORKER_PASSWORD);
  return {
    name,
    adminUrl,
    workerUrl: urlFor(ADMIN_URL, name, 'kt_worker', WORKER_PASSWORD),
    drop: () => adminQuery(ADMIN_URL, `drop database if exists ${name} with (force)`),
  };
}

export interface Seed {
  schoolA: string;
  schoolB: string;
  users: Record<
    'aOwner' | 'aTeacher' | 'aStudent' | 'bOwner' | 'bTeacher' | 'bStudent' | 'both' | 'outsider',
    string
  >;
  members: { a: string[]; b: string[] };
}

/** Two schools with staff and students, written as admin (bypassing RLS). */
export async function seedSchools(adminUrl: string): Promise<Seed> {
  const u = {
    aOwner: randomUUID(),
    aTeacher: randomUUID(),
    aStudent: randomUUID(),
    bOwner: randomUUID(),
    bTeacher: randomUUID(),
    bStudent: randomUUID(),
    both: randomUUID(),
    outsider: randomUUID(),
  };
  const schoolA = randomUUID();
  const schoolB = randomUUID();
  const membership = [
    [schoolA, u.aOwner, 'owner'],
    [schoolA, u.aTeacher, 'teacher'],
    [schoolA, u.aStudent, 'student'],
    [schoolA, u.both, 'teacher'],
    [schoolB, u.bOwner, 'owner'],
    [schoolB, u.bTeacher, 'teacher'],
    [schoolB, u.bStudent, 'student'],
    [schoolB, u.both, 'student'],
  ] as const;

  const client = new pg.Client({ connectionString: adminUrl });
  await client.connect();
  try {
    for (const [key, id] of Object.entries(u)) {
      await client.query('insert into app.profiles (id, display_name) values ($1, $2)', [id, key]);
    }
    await client.query(
      `insert into app.schools (id, name, slug, created_by) values
         ($1, 'Alpha School', 'alpha-${schoolA.slice(0, 8)}', $2),
         ($3, 'Beta School', 'beta-${schoolB.slice(0, 8)}', $4)`,
      [schoolA, u.aOwner, schoolB, u.bOwner],
    );
    for (const [school, user, role] of membership) {
      await client.query(
        'insert into app.memberships (school_id, user_id, role) values ($1, $2, $3)',
        [school, user, role],
      );
    }
    await client.query('insert into app.ai_budgets (school_id) values ($1), ($2)', [
      schoolA,
      schoolB,
    ]);
  } finally {
    await client.end();
  }

  return {
    schoolA,
    schoolB,
    users: u,
    members: {
      a: membership.filter(([s]) => s === schoolA).map(([, user]) => user),
      b: membership.filter(([s]) => s === schoolB).map(([, user]) => user),
    },
  };
}

export async function asAdmin<T>(adminUrl: string, fn: (c: pg.Client) => Promise<T>): Promise<T> {
  const client = new pg.Client({ connectionString: adminUrl });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}
