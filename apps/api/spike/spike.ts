/**
 * Load and isolation spike: thousands of mixed requests through the real Worker
 * (wrangler dev, workerd, Hyperdrive emulation) against a local Postgres.
 * Every response is checked against ground truth written by the admin, so a
 * single row from the wrong school fails the run.
 *
 *   pnpm --filter @kiwiteach/api spike            # 10,000 requests, 64 in flight
 *   SPIKE_REQUESTS=2000 SPIKE_CONCURRENCY=32 pnpm --filter @kiwiteach/api spike
 */
import { type ChildProcess, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { createTestDatabase } from '@kiwiteach/db/testing';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import pg from 'pg';

const TOTAL = Number(process.env.SPIKE_REQUESTS ?? 10_000);
const CONCURRENCY = Number(process.env.SPIKE_CONCURRENCY ?? 64);
const SCHOOLS = 20;
const TEACHERS = 4;
const STUDENTS = 40;
const SHARED_USERS = 20; // teacher in one school, student in the next
const CREATORS = 40;
const SUPABASE_URL = 'https://kiwiteach-spike.supabase.co';
const KID = 'spike-key';

type Role = 'owner' | 'teacher' | 'student';
interface User {
  id: string;
  token: string;
  schools: Map<string, Role>;
}

// ---- seed -----------------------------------------------------------------

async function seed(adminUrl: string) {
  const schools = Array.from({ length: SCHOOLS }, () => randomUUID());
  const users = new Map<string, Map<string, Role>>();
  const members = new Map<string, Set<string>>(schools.map((s) => [s, new Set<string>()]));
  const rows: [string, string, Role][] = [];
  const add = (school: string, user: string, role: Role) => {
    if (!users.has(user)) users.set(user, new Map());
    users.get(user)?.set(school, role);
    members.get(school)?.add(user);
    rows.push([school, user, role]);
  };
  const owners = schools.map((school) => {
    const owner = randomUUID();
    add(school, owner, 'owner');
    for (let i = 0; i < TEACHERS; i++) add(school, randomUUID(), 'teacher');
    for (let i = 0; i < STUDENTS; i++) add(school, randomUUID(), 'student');
    return owner;
  });
  for (let i = 0; i < SHARED_USERS; i++) {
    const user = randomUUID();
    add(schools[i % SCHOOLS] as string, user, 'teacher');
    add(schools[(i + 1) % SCHOOLS] as string, user, 'student');
  }
  const creators = Array.from({ length: CREATORS }, () => randomUUID());

  const client = new pg.Client({ connectionString: adminUrl });
  await client.connect();
  try {
    const ids = [...users.keys(), ...creators];
    await client.query(
      `insert into app.profiles (id, display_name)
       select id, 'User ' || left(id::text, 8) from unnest($1::uuid[]) as id`,
      [ids],
    );
    await client.query(
      `insert into app.schools (id, name, slug, created_by)
       select s, 'School ' || n, 'school-' || n, o
       from unnest($1::uuid[], $2::uuid[]) with ordinality as t(s, o, n)`,
      [schools, owners],
    );
    await client.query(
      `insert into app.memberships (school_id, user_id, role)
       select * from unnest($1::uuid[], $2::uuid[], $3::app.member_role[])`,
      [rows.map((r) => r[0]), rows.map((r) => r[1]), rows.map((r) => r[2])],
    );
  } finally {
    await client.end();
  }
  return { schools, users, members, creators };
}

// ---- worker -----------------------------------------------------------------

async function freePort(): Promise<number> {
  const server = createServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  server.close();
  if (address === null || typeof address === 'string') throw new Error('no port');
  return address.port;
}

async function startWorker(workerUrl: string, jwksJson: string) {
  const port = await freePort();
  const child = spawn(
    'pnpm',
    [
      'exec',
      'wrangler',
      'dev',
      '--ip=127.0.0.1',
      `--port=${port}`,
      '--inspector-port=0',
      '--show-interactive-dev-session=false',
      '--var',
      'APP_ENV:test',
      `SUPABASE_URL:${SUPABASE_URL}`,
      `AUTH_JWKS_JSON:${jwksJson}`,
    ],
    {
      env: {
        ...process.env,
        WRANGLER_SEND_METRICS: 'false',
        CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE: workerUrl,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );
  let output = '';
  child.stdout?.on('data', (d) => {
    output += d;
  });
  child.stderr?.on('data', (d) => {
    output += d;
  });
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 120; i++) {
    if (child.exitCode !== null) throw new Error(`wrangler exited:\n${output}`);
    try {
      if ((await fetch(`${base}/api/health`)).ok) return { base, child };
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  child.kill();
  throw new Error(`wrangler did not start:\n${output}`);
}

// ---- requests ---------------------------------------------------------------

const failures: string[] = [];
const latencies: number[] = [];
const counts = new Map<string, number>();
let foreignRows = 0;

function fail(message: string) {
  if (failures.length < 20) failures.push(message);
}

function pick<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)] as T;
}

async function main() {
  const db = await createTestDatabase();
  let worker: { base: string; child: ChildProcess } | undefined;
  try {
    const truth = await seed(db.adminUrl);
    const { publicKey, privateKey } = await generateKeyPair('ES256', { extractable: true });
    const jwks = {
      keys: [{ ...(await exportJWK(publicKey)), kid: KID, alg: 'ES256', use: 'sig' }],
    };
    const sign = (sub: string) =>
      new SignJWT({ role: 'authenticated', email: `${sub.slice(0, 8)}@example.test` })
        .setProtectedHeader({ alg: 'ES256', kid: KID, typ: 'JWT' })
        .setSubject(sub)
        .setIssuer(`${SUPABASE_URL}/auth/v1`)
        .setAudience('authenticated')
        .setIssuedAt()
        .setExpirationTime('1h')
        .sign(privateKey);
    const users: User[] = await Promise.all(
      [...truth.users].map(async ([id, schools]) => ({ id, token: await sign(id), schools })),
    );
    const creators = await Promise.all(
      truth.creators.map(async (id) => ({ id, token: await sign(id) })),
    );
    console.log(
      `Seeded ${SCHOOLS} schools, ${users.length} members, ${creators.length} creators in ${db.name}`,
    );

    worker = await startWorker(db.workerUrl, JSON.stringify(jwks));
    const { base } = worker;
    const request = async (kind: string, token: string, path: string, init: RequestInit = {}) => {
      const started = performance.now();
      const res = await fetch(`${base}${path}`, {
        ...init,
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      });
      const body = (await res.json()) as Record<string, unknown>;
      latencies.push(performance.now() - started);
      counts.set(`${kind} ${res.status}`, (counts.get(`${kind} ${res.status}`) ?? 0) + 1);
      return { status: res.status, body };
    };

    const ops: Record<string, () => Promise<void>> = {
      async me() {
        const user = pick(users);
        const { status, body } = await request('me', user.token, '/api/me');
        if (status !== 200) return fail(`me ${status}`);
        const schools = body.schools as { id: string; role: Role }[];
        for (const s of schools) {
          if (user.schools.get(s.id) !== s.role) {
            foreignRows++;
            fail(`me: ${user.id} saw ${s.id} as ${s.role}`);
          }
        }
        if (schools.length !== user.schools.size) fail(`me: ${user.id} missing schools`);
      },
      async ownSchool() {
        const user = pick(users);
        const [school, role] = pick([...user.schools]);
        const { status, body } = await request('school own', user.token, `/api/schools/${school}`);
        const got = body.school as { id: string; role: Role } | undefined;
        if (status !== 200 || got?.id !== school || got.role !== role) fail(`own school ${status}`);
      },
      async foreignSchool() {
        const user = pick(users);
        const school = pick(truth.schools.filter((s) => !user.schools.has(s)));
        const { status } = await request('school foreign', user.token, `/api/schools/${school}`);
        if (status !== 404) {
          foreignRows++;
          fail(`foreign school ${status}`);
        }
      },
      async ownMembers() {
        const user = pick(users);
        const [school, role] = pick([...user.schools]);
        let cursor: string | null = null;
        let pages = 0;
        do {
          const query: string = cursor ? `&cursor=${encodeURIComponent(cursor)}` : '';
          const { status, body } = await request(
            'members own',
            user.token,
            `/api/schools/${school}/members?limit=20${query}`,
          );
          if (role === 'student') {
            if (status !== 403) fail(`student members ${status}`);
            return;
          }
          if (status !== 200) return fail(`members ${status}`);
          for (const m of body.members as { userId: string }[]) {
            if (!truth.members.get(school)?.has(m.userId)) {
              foreignRows++;
              fail(`members: ${m.userId} is not in ${school}`);
            }
          }
          cursor = body.nextCursor as string | null;
        } while (cursor && ++pages < 3);
      },
      async foreignMembers() {
        const user = pick(users);
        const school = pick(truth.schools.filter((s) => !user.schools.has(s)));
        const { status } = await request(
          'members foreign',
          user.token,
          `/api/schools/${school}/members`,
        );
        if (status !== 404) {
          foreignRows++;
          fail(`foreign members ${status}`);
        }
      },
      async create() {
        const creator = pick(creators);
        const slug = `spike-${randomUUID().slice(0, 12)}`;
        const { status } = await request('create', creator.token, '/api/schools', {
          method: 'POST',
          body: JSON.stringify({ name: 'Spike School', slug }),
        });
        // 409 school_limit is expected once a creator reaches 10 schools.
        if (status !== 201 && status !== 409) fail(`create ${status}`);
      },
    };
    const mix: [string, number][] = [
      ['me', 30],
      ['ownSchool', 25],
      ['foreignSchool', 20],
      ['ownMembers', 13],
      ['foreignMembers', 10],
      ['create', 2],
    ];
    const weighted = mix.flatMap(([name, weight]) => Array<string>(weight).fill(name));

    let issued = 0;
    const started = performance.now();
    await Promise.all(
      Array.from({ length: CONCURRENCY }, async () => {
        while (issued < TOTAL) {
          issued++;
          const op = ops[pick(weighted)];
          await op?.().catch((err: unknown) => fail(`threw: ${String(err)}`));
        }
      }),
    );
    const seconds = (performance.now() - started) / 1000;

    latencies.sort((a, b) => a - b);
    const pct = (p: number) =>
      latencies[Math.min(latencies.length - 1, Math.floor(p * latencies.length))]?.toFixed(1);
    console.log(
      `\nHTTP requests: ${latencies.length} in ${seconds.toFixed(1)} s (${(latencies.length / seconds).toFixed(0)}/s), ${CONCURRENCY} in flight`,
    );
    console.log(`Latency ms: p50 ${pct(0.5)}, p95 ${pct(0.95)}, p99 ${pct(0.99)}, max ${pct(1)}`);
    console.log('\nResponses:');
    for (const [key, n] of [...counts].sort()) console.log(`  ${key.padEnd(22)} ${n}`);
    console.log(`\nForeign rows or wrong roles seen: ${foreignRows}`);
    console.log(`Failures: ${failures.length ? `\n  ${failures.join('\n  ')}` : 0}`);
    process.exitCode = failures.length || foreignRows ? 1 : 0;
  } finally {
    worker?.child.kill();
    await db.drop();
  }
}

await main();
