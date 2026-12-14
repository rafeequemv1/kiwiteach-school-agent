import type { SubjectTally } from '@kiwiteach/shared';
import * as z from 'zod';
import { fromStoreDifficulty, LIVE_STATUS } from '../../lib/bank-store';
import { bank } from '../../lib/class-test';
import { loadClass } from '../../lib/roster';
import { subjectFilter } from './bank-match';
import { accuracy } from './people';
import { outcome } from './stats';
import { bestScores, MAX_ROWS, recentExams, short } from './stats-util';
import { readTool } from './types';

/** More analytics tools: subject accuracy, the question bank, exam participation and AI usage. */

export const subjectAccuracy = readTool({
  name: 'subject_accuracy',
  kind: 'read',
  permission: 'students.manage',
  description:
    'Accuracy (%) by subject or topic across submitted online exams, weakest first: the whole school, or one class (classId). Use for weakest topics and what to revise.',
  parameters: { type: 'object', properties: { classId: { type: 'string' } } },
  args: z.object({ classId: z.uuid().optional() }),
  async run({ db, schoolId }, { classId }) {
    const klass = classId ? await loadClass(db, schoolId, classId) : null;
    let q = db.query
      .selectFrom('online_exams as e')
      .innerJoin('exam_attempts as a', 'a.exam_id', 'e.id')
      .select('a.breakdown')
      .where('e.school_id', '=', schoolId)
      .where('a.school_id', '=', schoolId)
      .where('a.status', '=', 'submitted');
    if (classId) {
      q = q
        .innerJoin('school_students as s', 's.user_id', 'a.user_id')
        .where('s.school_id', '=', schoolId)
        .where('s.class_id', '=', classId);
    }
    const rows = await q.limit(5000).execute();
    const subjects = accuracy(
      rows.map((r) => (r.breakdown ? JSON.parse(r.breakdown) : {}) as Record<string, SubjectTally>),
    ).slice(0, MAX_ROWS);
    return outcome(
      {
        title: `${klass ? `${short(klass.name)}: ` : ''}accuracy by subject`,
        labels: subjects.map((s) => short(s.subject)),
        series: [{ label: 'Accuracy %', data: subjects.map((s) => s.accuracyPercent) }],
        unit: '%',
        defaultType: 'bar',
      },
      klass?.name ?? null,
    );
  },
});

export const questionBankStats = readTool({
  name: 'question_bank_stats',
  kind: 'read',
  permission: 'questions.read',
  description:
    "Counts in the school's question bank: by chapter (most questions first; optional subject), by difficulty or by question type (optional chapterId), or usage (questions the school's class tests used, by chapter).",
  parameters: {
    type: 'object',
    properties: {
      by: { type: 'string', enum: ['chapter', 'difficulty', 'type', 'usage'] },
      chapterId: { type: 'string' },
      subject: { type: 'string' },
    },
    required: ['by'],
  },
  args: z.object({
    by: z.enum(['chapter', 'difficulty', 'type', 'usage']),
    chapterId: z.string().min(1).max(64).optional(),
    subject: z.string().max(60).optional(),
  }),
  async run({ db, schoolId }, { by, chapterId, subject }) {
    if (by === 'usage') {
      const rows = await db.query
        .selectFrom('class_test_questions as t')
        .innerJoin('questions as q', 'q.id', 't.question_id')
        .innerJoin('chapters as c', 'c.id', 'q.chapter_id')
        .innerJoin('school_question_banks as a', 'a.kb_id', 'c.kb_id')
        .select((eb) => ['c.name', eb.fn.countAll<number>().as('n')])
        .where('t.school_id', '=', schoolId)
        .where('a.school_id', '=', schoolId)
        .groupBy('c.id')
        .orderBy('n', 'desc')
        .limit(MAX_ROWS)
        .execute();
      return outcome({
        title: 'Questions used in class tests, by chapter',
        labels: rows.map((r) => short(r.name)),
        series: [{ label: 'Questions used', data: rows.map((r) => Number(r.n)) }],
        unit: null,
        defaultType: 'bar',
      });
    }
    let q = bank(db, schoolId)
      .innerJoin('questions as q', 'q.chapter_id', 'c.id')
      .where('q.status', '=', LIVE_STATUS);
    if (chapterId) q = q.where('c.id', '=', chapterId);
    if (subject?.trim()) q = q.where(subjectFilter(subject));
    const column =
      by === 'chapter' ? 'c.name' : by === 'difficulty' ? 'q.difficulty' : 'q.question_type';
    const rows = await q
      .select((eb) => [eb.ref(column).as('label'), eb.fn.countAll<number>().as('n')])
      .groupBy(column)
      .orderBy('n', 'desc')
      .limit(MAX_ROWS)
      .execute();
    return outcome({
      title: `Question bank by ${by}`,
      labels: rows.map((r) =>
        short(
          String(
            (by === 'difficulty' ? fromStoreDifficulty(String(r.label)) : r.label) ?? 'Unrated',
          ),
        ),
      ),
      series: [{ label: 'Questions', data: rows.map((r) => Number(r.n)) }],
      unit: null,
      defaultType: by === 'chapter' ? 'bar' : 'pie',
    });
  },
});

export const examParticipation = readTool({
  name: 'exam_participation',
  kind: 'read',
  permission: 'students.manage',
  description:
    'Online exam attendance: for each recent exam, how many assigned students submitted and how many did not; the whole school or one class (classId).',
  parameters: {
    type: 'object',
    properties: { classId: { type: 'string' }, limit: { type: 'integer' } },
  },
  args: z.object({
    classId: z.uuid().optional(),
    limit: z.coerce.number().int().min(1).max(MAX_ROWS).default(10),
  }),
  async run({ db, schoolId }, { classId, limit }) {
    const klass = classId ? await loadClass(db, schoolId, classId) : null;
    const exams = await recentExams(db, schoolId, limit, classId);
    const ids = exams.map((e) => e.id);
    const assigned = ids.length
      ? await db.query
          .selectFrom('exam_classes as k')
          .innerJoin('school_students as s', 's.class_id', 'k.class_id')
          .select(['k.exam_id', 's.user_id'])
          .where('k.school_id', '=', schoolId)
          .where('s.school_id', '=', schoolId)
          .where('k.exam_id', 'in', ids)
          .$if(Boolean(classId), (b) => b.where('k.class_id', '=', classId ?? ''))
          .limit(50_000)
          .execute()
      : [];
    const best = await bestScores(db, schoolId, ids);
    const submitted: number[] = [];
    const missed: (number | null)[] = [];
    for (const e of exams) {
      const who = assigned.filter((a) => a.exam_id === e.id);
      const took = best.get(e.id) ?? new Map();
      if (who.length === 0) {
        submitted.push(took.size);
        missed.push(null);
        continue;
      }
      const done = who.filter((a) => a.user_id && took.has(a.user_id)).length;
      submitted.push(done);
      missed.push(who.length - done);
    }
    return outcome(
      {
        title: `${klass ? `${short(klass.name)}: ` : ''}exam participation`,
        labels: exams.map((e) => short(e.name)),
        series: [
          { label: 'Submitted', data: submitted },
          { label: 'Did not submit', data: missed },
        ],
        unit: null,
        defaultType: 'bar',
      },
      klass?.name ?? null,
    );
  },
});

const istDay = (seconds: number) =>
  new Date((seconds + 5.5 * 3600) * 1000).toISOString().slice(0, 10);

export const aiUsageStats = readTool({
  name: 'ai_usage_stats',
  kind: 'read',
  permission: 'audit.read',
  description:
    "The school's AI assistant use (school admins only): questions per day, or per person, over the last N days (default 30).",
  parameters: {
    type: 'object',
    properties: {
      by: { type: 'string', enum: ['day', 'person'] },
      days: { type: 'integer' },
    },
    required: ['by'],
  },
  args: z.object({
    by: z.enum(['day', 'person']),
    days: z.coerce.number().int().min(1).max(90).default(30),
  }),
  async run({ db, schoolId }, { by, days }) {
    const since = Math.floor(Date.now() / 1000) - days * 86_400;
    const rows = await db.query
      .selectFrom('ai_usage')
      .select(['user_id', 'created_at'])
      .where('school_id', '=', schoolId)
      .where('task', '=', 'chat')
      .where('created_at', '>=', since)
      .limit(50_000)
      .execute();
    const counts = new Map<string, number>();
    for (const r of rows) {
      const key = by === 'day' ? istDay(r.created_at) : (r.user_id ?? '');
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    let entries = [...counts.entries()];
    if (by === 'day') {
      entries.sort(([a], [b]) => (a < b ? -1 : 1));
      entries = entries.slice(-MAX_ROWS);
    } else {
      entries.sort((a, b) => b[1] - a[1]);
      entries = entries.slice(0, MAX_ROWS);
      const ids = entries.map(([id]) => id).filter(Boolean);
      const people = ids.length
        ? await db.query
            .selectFrom('memberships as m')
            .innerJoin('users as u', 'u.id', 'm.user_id')
            .select(['u.id', 'u.display_name'])
            .where('m.school_id', '=', schoolId)
            .where('u.id', 'in', ids)
            .execute()
        : [];
      const name = new Map(people.map((p) => [p.id, p.display_name]));
      entries = entries.map(([id, n], i) => [name.get(id) ?? `Member ${i + 1}`, n]);
    }
    return outcome({
      title: by === 'day' ? `AI questions per day, last ${days} days` : 'AI questions per person',
      labels: entries.map(([k]) => short(k, 30)),
      series: [{ label: 'Questions', data: entries.map(([, n]) => n) }],
      unit: null,
      defaultType: by === 'day' ? 'line' : 'bar',
    });
  },
});
