/**
 * Load and isolation spike: thousands of mixed requests through the real Worker
 * (wrangler dev, workerd, a local D1 database, the tenant guard, cookie sessions).
 * Every response is checked against the seeded ground truth, so a single row
 * from the wrong school fails the run.
 *
 *   pnpm --filter @kiwiteach/api spike            # 10,000 requests, 64 in flight
 *   SPIKE_REQUESTS=2000 SPIKE_CONCURRENCY=32 pnpm --filter @kiwiteach/api spike
 */
import { type ChildProcess, execFileSync, spawn } from 'node:child_process';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const TOTAL = Number(process.env.SPIKE_REQUESTS ?? 10_000);
const CONCURRENCY = Number(process.env.SPIKE_CONCURRENCY ?? 64);
const SCHOOLS = 20;
const TEACHERS = 4;
const STUDENTS = 40;
const SHARED_USERS = 20; // teacher in one school, student in the next
const CREATORS = 40;

type Role = 'owner' | 'teacher' | 'student';
interface User {
  id: string;
  token: string;
  schools: Map<string, Role>;
}

// ---- seed -----------------------------------------------------------------

const quote = (v: string) => `'${v.replace(/'/g, "''")}'`;
const tokenHash = (token: string) => createHash('sha256').update(token).digest('hex');

function seed(dir: string) {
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
  const tokens = new Map<string, string>();
  const ids = [...users.keys(), ...creators];
  const expires = Math.floor(Date.now() / 1000) + 3600;
  const sql: string[] = [];
  for (const id of ids) {
    const token = randomBytes(32).toString('base64url');
    tokens.set(id, token);
    sql.push(
      `insert into users (id, email, display_name) values (${quote(id)}, ${quote(`${id}@spike.test`)}, ${quote(`User ${id.slice(0, 8)}`)});`,
      `insert into sessions (token_hash, user_id, expires_at) values (${quote(tokenHash(token))}, ${quote(id)}, ${expires});`,
    );
  }
  schools.forEach((s, i) => {
    sql.push(
      `insert into schools (id, name, slug, created_by) values (${quote(s)}, 'School ${i + 1}', 'school-${i + 1}', ${quote(owners[i] as string)});`,
    );
  });
  for (const [school, user, role] of rows) {
    sql.push(
      `insert into memberships (school_id, user_id, role) values (${quote(school)}, ${quote(user)}, '${role}');`,
    );
  }
  const file = join(dir, 'seed.sql');
  writeFileSync(file, sql.join('\n'));
  return { schools, users, members, creators, tokens, file };
}

function wrangler(args: string[], dir: string) {
  execFileSync('pnpm', ['exec', 'wrangler', ...args, '--persist-to', dir], {
    env: { ...process.env, WRANGLER_SEND_METRICS: 'false' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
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

async function startWorker(dir: string) {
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
      '--persist-to',
      dir,
      '--var',
      'APP_ENV:test',
      'APP_URL:http://127.0.0.1',
      `AUTH_SECRET:${randomBytes(32).toString('hex')}`,
    ],
    {
      env: {
        ...process.env,
        WRANGLER_SEND_METRICS: 'false',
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
  const dir = mkdtempSync(join(tmpdir(), 'kiwiteach-spike-'));
  let worker: { base: string; child: ChildProcess } | undefined;
  try {
    const truth = seed(dir);
    wrangler(['d1', 'migrations', 'apply', 'DB', '--local'], dir);
    wrangler(['d1', 'execute', 'DB', '--local', '--file', truth.file], dir);
    const users: User[] = [...truth.users].map(([id, schools]) => ({
      id,
      token: truth.tokens.get(id) as string,
      schools,
    }));
    const creators = truth.creators.map((id) => ({ id, token: truth.tokens.get(id) as string }));
    console.log(`Seeded ${SCHOOLS} schools, ${users.length} members, ${creators.length} creators`);

    worker = await startWorker(dir);
    const { base } = worker;
    const request = async (kind: string, token: string, path: string, init: RequestInit = {}) => {
      const started = performance.now();
      const res = await fetch(`${base}${path}`, {
        ...init,
        headers: { cookie: `__Host-kt_session=${token}`, 'content-type': 'application/json' },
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
    rmSync(dir, { recursive: true, force: true });
  }
}

await main();
