import type { Context } from 'hono';
import type { Compilable } from 'kysely';
import type { AppEnv } from '../env';
import { newExamCode } from '../exams/exam-info';
import { asUserId, forNewSchool } from '../lib/tenant';
import {
  DEMO_CLASSES,
  DEMO_EXAMS,
  DEMO_SCHOOL_NAME,
  demoResult,
  MARKS_CORRECT,
  MARKS_WRONG,
} from './fixtures';

/** A demo school's AI allowance. Demo answers are canned and cost nothing. */
const DEMO_AI_BUDGET = 100_000;
const DAY = 86_400;

export interface DemoStudentAccount {
  userId: string;
  name: string;
  classKey: string;
}

/**
 * Fills a new demo school, owned by the signed-in demo teacher, with the
 * fixtures: classes, the roster (each student with their own demo account),
 * two closed online tests and everyone's graded attempt. One atomic batch,
 * every statement checked by the tenant guard: school rows in the new
 * school's scope, each attempt in its student's own scope.
 */
export async function seedDemoSchool(
  c: Context<AppEnv>,
  students: readonly DemoStudentAccount[],
): Promise<string> {
  const schoolId = crypto.randomUUID();
  const teacherId = c.var.user.id;
  const now = Math.floor(Date.now() / 1000);
  const slug = `demo-${schoolId.slice(0, 8)}`;
  const classIds = new Map(DEMO_CLASSES.map((k) => [k.key, crypto.randomUUID()]));
  const exams = DEMO_EXAMS.map((e) => ({
    ...e,
    id: crypto.randomUUID(),
    opensAt: now - e.daysAgo * DAY,
  }));

  const attempts = await Promise.all(
    students.flatMap((s) =>
      exams.map((e) =>
        asUserId(c.env, s.userId, async (db) => {
          const r = demoResult(s.name, e);
          const startedAt = e.opensAt + 600;
          return {
            query: db.query.insertInto('exam_attempts').values({
              exam_id: e.id,
              user_id: s.userId,
              school_id: schoolId,
              student_name: s.name,
              status: 'submitted',
              started_at: startedAt,
              deadline: startedAt + 3600,
              submitted_at: startedAt + 2400,
              submitted_by: 'student',
              score: r.score,
              correct_count: r.correct,
              wrong_count: r.wrong,
              unattempted_count: r.unattempted,
              answers: null,
              breakdown: JSON.stringify(r.subjects),
            }),
          };
        }),
      ),
    ),
  );

  await forNewSchool(c, schoolId, (db) => {
    const q = db.query;
    const statements: Compilable<unknown>[] = [
      q.insertInto('schools').values({
        id: schoolId,
        name: DEMO_SCHOOL_NAME,
        slug,
        created_by: teacherId,
      }),
      // The demo shows every feature, which the default plan does not include.
      q
        .insertInto('school_plans')
        .values({ school_id: schoolId, plan_key: 'pro', source: 'operator' }),
      q.insertInto('memberships').values([
        { school_id: schoolId, user_id: teacherId, role: 'owner' },
        ...students.map((s) => ({
          school_id: schoolId,
          user_id: s.userId,
          role: 'student' as const,
        })),
      ]),
      q
        .insertInto('ai_budgets')
        .values({ school_id: schoolId, monthly_limit_micros: DEMO_AI_BUDGET }),
      q.insertInto('audit_log').values({
        school_id: schoolId,
        actor_id: teacherId,
        action: 'demo.start',
        target: slug,
        request_id: c.var.requestId,
      }),
      q.insertInto('school_classes').values(
        DEMO_CLASSES.map((k) => ({
          id: classIds.get(k.key) ?? '',
          school_id: schoolId,
          name: k.name,
          join_code: newExamCode(),
        })),
      ),
      q.insertInto('school_students').values(
        students.map((s, i) => ({
          id: crypto.randomUUID(),
          school_id: schoolId,
          class_id: classIds.get(s.classKey) ?? null,
          name: s.name,
          roll_number: String(101 + i),
          user_id: s.userId,
        })),
      ),
      ...exams.map((e) =>
        q.insertInto('online_exams').values({
          id: e.id,
          school_id: schoolId,
          created_by: teacherId,
          test_id: null,
          name: e.name,
          school_name: DEMO_SCHOOL_NAME,
          code: newExamCode(),
          opens_at: e.opensAt,
          closes_at: e.opensAt + 2 * 3600,
          duration_minutes: 60,
          marks_correct: MARKS_CORRECT,
          marks_wrong: MARKS_WRONG,
          shuffle: 1,
          results: 'on_submit',
          question_count: e.questionCount,
        }),
      ),
      q.insertInto('exam_classes').values(
        exams.flatMap((e) =>
          DEMO_CLASSES.map((k) => ({
            exam_id: e.id,
            class_id: classIds.get(k.key) ?? '',
            school_id: schoolId,
          })),
        ),
      ),
      ...attempts.map((a) => a.query),
    ];
    return db.batch(statements);
  });
  return schoolId;
}
