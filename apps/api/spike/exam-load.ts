/**
 * Online exam load test: several schools run an online exam at the same moment
 * and every student starts, autosaves repeatedly and submits at once, through
 * the real Worker (wrangler dev, workerd, Durable Objects, a local D1 and R2).
 *
 * Every score is checked against the answers that student last saved, and
 * every teacher's results page must count every student, so a lost save, a
 * wrong grade or a mixed-up attempt fails the run.
 *
 *   pnpm --filter @kiwiteach/api exam-load                # 5 exams × 100 students
 *   EXAMS=10 STUDENTS=80 SAVES=15 pnpm --filter @kiwiteach/api exam-load
 */
import type { ChildProcess } from 'node:child_process';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startWorker, wrangler } from './worker';

const EXAMS = Number(process.env.EXAMS ?? 5);
const STUDENTS = Number(process.env.STUDENTS ?? 100); // per exam
const SAVES = Number(process.env.SAVES ?? 10); // autosaves per student
const QUESTIONS = 30;
const MARKS = { correct: 4, wrong: 1 };

const quote = (v: string) => `'${v.replace(/'/g, "''")}'`;
const tokenHash = (t: string) => createHash('sha256').update(t).digest('hex');

interface Account {
  id: string;
  token: string;
}

function seed(dir: string) {
  const sql: string[] = [];
  const expires = Math.floor(Date.now() / 1000) + 3600;
  const account = (name: string): Account => {
    const id = randomUUID();
    const token = randomBytes(32).toString('base64url');
    sql.push(
      `insert into users (id, email, display_name) values (${quote(id)}, ${quote(`${id}@load.test`)}, ${quote(name)});`,
      `insert into sessions (token_hash, user_id, expires_at) values (${quote(tokenHash(token))}, ${quote(id)}, ${expires});`,
    );
    return { id, token };
  };
  const kb = randomUUID();
  const chapter = randomUUID();
  sql.push(
    `insert into knowledge_bases (id, name, created_at, is_catalog) values (${quote(kb)}, 'Load set', '2026', 1);`,
    `insert into chapters (id, subject_id, class_id, kb_id, name, created_at) values (${quote(chapter)}, 's', 'c', ${quote(kb)}, 'Load chapter', '2026');`,
  );
  const key = new Map<string, number>();
  for (let i = 0; i < QUESTIONS; i++) {
    const id = randomUUID();
    key.set(id, i % 4);
    sql.push(
      `insert into questions (id, exam_id, subject, chapter_id, stem, options, answer, source, status) select ${quote(id)}, id, 'physics', ${quote(chapter)}, 'Load question ${i + 1}', '[{"label":"A","text":"a"},{"label":"B","text":"b"},{"label":"C","text":"c"},{"label":"D","text":"d"}]', '{"index":${i % 4}}', 'kiwiteach', 'verified' from exams where slug = 'neet';`,
      `insert into question_exams (question_id, exam_id) select ${quote(id)}, id from exams where slug = 'neet';`,
    );
  }
  const exams = Array.from({ length: EXAMS }, (_, e) => {
    const school = randomUUID();
    const teacher = account(`Teacher ${e + 1}`);
    sql.push(
      `insert into schools (id, name, slug, created_by) values (${quote(school)}, 'Load School ${e + 1}', 'load-${e + 1}', ${quote(teacher.id)});`,
      `insert into memberships (school_id, user_id, role) values (${quote(school)}, ${quote(teacher.id)}, 'owner');`,
    );
    const students = Array.from({ length: STUDENTS }, (_, s) =>
      account(`Student ${e + 1}-${s + 1}`),
    );
    return { school, teacher, students };
  });
  const file = join(dir, 'seed.sql');
  writeFileSync(file, sql.join('\n'));
  return { chapter, key, exams, file };
}

let lastLogs: (() => string) | undefined;
const latencies = new Map<string, number[]>();
const statuses = new Map<string, number>();
const failures: string[] = [];
const fail = (m: string) => {
  if (failures.length < 20) failures.push(m);
};

function percentile(values: number[], p: number) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))] ?? 0;
}

async function main() {
  const dir = mkdtempSync(join(tmpdir(), 'kiwiteach-exam-load-'));
  let worker: { base: string; child: ChildProcess; logs: () => string } | undefined;
  try {
    const truth = seed(dir);
    wrangler(['d1', 'migrations', 'apply', 'DB', '--local'], dir);
    wrangler(['d1', 'execute', 'DB', '--local', '--file', truth.file], dir);
    worker = await startWorker(dir);
    lastLogs = worker.logs;
    const { base } = worker;

    async function call<T>(kind: string, who: Account, path: string, body?: unknown) {
      const started = performance.now();
      const res = await fetch(`${base}${path}`, {
        method:
          body === undefined && !path.endsWith('/start') && !path.endsWith('/submit')
            ? 'GET'
            : 'POST',
        headers: { cookie: `__Host-kt_session=${who.token}`, 'content-type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const json = (await res.json()) as T;
      const list = latencies.get(kind) ?? [];
      list.push(performance.now() - started);
      latencies.set(kind, list);
      statuses.set(`${kind} ${res.status}`, (statuses.get(`${kind} ${res.status}`) ?? 0) + 1);
      if (!res.ok) fail(`${kind} ${res.status} ${JSON.stringify(json).slice(0, 200)}`);
      return json;
    }

    // Each teacher builds a test and publishes it as an exam that is open now.
    const now = Math.floor(Date.now() / 1000);
    const published = await Promise.all(
      truth.exams.map(async (e) => {
        const test = await call<{ test: { id: string } }>(
          'setup',
          e.teacher,
          `/api/schools/${e.school}/tests`,
          {
            name: 'Load test',
            chapters: [{ chapterId: truth.chapter, count: QUESTIONS }],
          },
        );
        if (!test.test) throw new Error(`could not build the test: ${failures.join('; ')}`);
        const { exam } = await call<{ exam: { id: string; code: string } }>(
          'setup',
          e.teacher,
          `/api/schools/${e.school}/online-exams`,
          {
            testId: test.test.id,
            name: 'Load exam',
            opensAt: now - 60,
            closesAt: now + 3600,
            durationMinutes: 60,
            marksCorrect: MARKS.correct,
            marksWrong: MARKS.wrong,
            shuffle: true,
            results: 'on_submit',
          },
        );
        return { ...e, exam };
      }),
    );
    const total = EXAMS * STUDENTS;
    console.log(`${EXAMS} exams published; ${total} students start together, ${SAVES} saves each`);

    // Everyone at once: start, autosave SAVES times, submit; check the score.
    const started = performance.now();
    let mismatches = 0;
    await Promise.all(
      published.flatMap((e) =>
        e.students.map(async (student) => {
          const session = await call<{ questions: { id: string }[] }>(
            'start',
            student,
            `/api/online-tests/${e.exam.code}/start`,
          );
          const answers: Record<string, number> = {};
          for (let i = 0; i < SAVES; i++) {
            for (const q of session.questions ?? []) {
              if (Math.random() < 0.15) answers[q.id] = Math.floor(Math.random() * 4);
            }
            await call('save', student, `/api/online-tests/attempts/${e.exam.id}/answers`, {
              answers,
            });
          }
          const status = await call<{ result: { score: number } | null }>(
            'submit',
            student,
            `/api/online-tests/attempts/${e.exam.id}/submit`,
          );
          let expected = 0;
          for (const [id, chosen] of Object.entries(answers)) {
            expected += chosen === truth.key.get(id) ? MARKS.correct : -MARKS.wrong;
          }
          if (status.result?.score !== expected) {
            mismatches++;
            fail(`score ${status.result?.score} != expected ${expected}`);
          }
        }),
      ),
    );
    const seconds = (performance.now() - started) / 1000;

    // Every teacher sees every one of their students, graded.
    for (const e of published) {
      const results = await call<{ exam: { started: number; submitted: number } }>(
        'results',
        e.teacher,
        `/api/schools/${e.school}/online-exams/${e.exam.id}`,
      );
      if (results.exam.started !== STUDENTS || results.exam.submitted !== STUDENTS) {
        fail(
          `exam ${e.exam.id}: ${results.exam.started} started, ${results.exam.submitted} submitted`,
        );
      }
    }

    const requests = [...latencies.values()].reduce((n, l) => n + l.length, 0);
    console.log(
      `\n${requests} requests in ${seconds.toFixed(1)} s (${(requests / seconds).toFixed(0)}/s)`,
    );
    for (const [kind, list] of latencies) {
      console.log(
        `${kind.padEnd(8)} n=${String(list.length).padStart(5)}  p50 ${percentile(list, 50).toFixed(0)} ms  p95 ${percentile(list, 95).toFixed(0)} ms  p99 ${percentile(list, 99).toFixed(0)} ms`,
      );
    }
    console.log('statuses:', Object.fromEntries(statuses));
    console.log(`score mismatches: ${mismatches}`);
    if (failures.length > 0) {
      console.error(`\nFAILED:\n${failures.join('\n')}`);
      process.exitCode = 1;
    } else {
      console.log(`\nexam load test passed: ${total} students, every score correct`);
    }
  } finally {
    worker?.child.kill();
    rmSync(dir, { recursive: true, force: true });
  }
}

main().catch((e) => {
  console.error(e);
  if (process.env.SHOW_LOGS) console.error(lastLogs?.());
  process.exit(1);
});
