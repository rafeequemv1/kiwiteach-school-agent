import { DurableObject } from 'cloudflare:workers';
import {
  type Answers,
  EXAM_GRACE_SECONDS,
  type ExamScore,
  type Integrity,
  integrityTotal,
  type SubjectTally,
} from '@kiwiteach/shared';
import type { Bindings } from '../env';
import { asUserId } from '../lib/tenant';
import { errorFields, log } from '../log';
import { type AnswerKinds, bySubject, cleanAnswers, grade, type Marking } from './grade';
import { type OptionOrders, toPublished } from './option-order';
import { getKey } from './paper-store';

/**
 * One student's attempt at one online exam (named `${examId}:${userId}`, and
 * `${examId}:${userId}:${n}` for retake n).
 *
 * Every attempt is its own Durable Object, so any number of students can take
 * any number of exams at once without sharing a bottleneck: autosaves land
 * here, never in D1. The object keeps the deadline, grades on the server, and
 * submits by itself when time runs out (an alarm), so closing the browser
 * still records a result. It writes D1 once, as the student, when graded.
 */

/** Saves arriving this long after the deadline still count (slow networks). */
export const SAVE_GRACE_SECONDS = EXAM_GRACE_SECONDS;
/** Time-ups are graded over this spread, so a whole hall closing at once does not hit D1 together. */
const GRADE_SPREAD_SECONDS = 60;
const RETRY_SECONDS = 30;
/** Storage is cleared this long after the result is recorded; D1 keeps the result. */
const KEEP_SECONDS = 30 * 24 * 3600;

export interface AttemptStart {
  examId: string;
  userId: string;
  startedAt: number;
  deadline: number;
  /** Question ids in this student's order. */
  order: string[];
  optionCounts: Record<string, number>;
  /** Questions not answered with one option; missing: none. */
  answerKinds?: AnswerKinds;
  marking: Marking;
  /** For writing the result when the D1 row from the start is missing. */
  schoolId?: string;
  studentName?: string;
  /** Which try this is; missing (objects begun before retakes) means 1. */
  attemptNo?: number;
  /** Hand in after this many integrity events; missing or null never does. */
  violationLimit?: number | null;
  /** Each question's option order for this student (option-order.ts); missing: as published. */
  optionOrders?: OptionOrders;
}

type By = 'student' | 'time' | 'integrity';
const NO_EVENTS: Integrity = { fullscreenExits: 0, tabSwitches: 0, clipboard: 0 };

export interface AttemptFinal extends ExamScore {
  subjects?: Record<string, SubjectTally>;
  submittedAt: number;
  submittedBy: By;
  integrity?: Integrity;
  recorded: boolean;
}

export interface AttemptView {
  startedAt: number;
  deadline: number;
  order: string[];
  /** Answers in the published option order. */
  answers: Answers;
  final: AttemptFinal | null;
  optionOrders?: OptionOrders;
}

export type SaveResult =
  | { ok: true; savedAt: number; deadline: number; submitted: boolean }
  | { ok: false; code: 'not_started' | 'time_up' | 'already_submitted' };

const now = () => Math.floor(Date.now() / 1000);

export class ExamAttempt extends DurableObject<Bindings> {
  private get store() {
    return this.ctx.storage;
  }

  private async read(): Promise<AttemptView | null> {
    const [meta, answers, final] = await Promise.all([
      this.store.get<AttemptStart>('meta'),
      this.store.get<Answers>('answers'),
      this.store.get<AttemptFinal>('final'),
    ]);
    if (!meta) return null;
    return {
      startedAt: meta.startedAt,
      deadline: meta.deadline,
      order: meta.order,
      answers: answers ?? {},
      final: final ?? null,
      ...(meta.optionOrders && { optionOrders: meta.optionOrders }),
    };
  }

  /** Starts the attempt, or returns it unchanged if it has started already. */
  async begin(start: AttemptStart): Promise<AttemptView> {
    const existing = await this.read();
    if (existing) return existing;
    await this.store.put({ meta: start, answers: {} });
    await this.store.setAlarm(gradeTime(start.deadline) * 1000);
    return { ...start, answers: {}, final: null };
  }

  async view(): Promise<AttemptView | null> {
    return this.read();
  }

  /**
   * Replaces the saved answers (the browser sends all of them each time, as
   * the indexes the student saw; they are kept in the published order) and
   * raises the integrity counters it sends; they never go down. Reaching the
   * exam's violation limit hands the attempt in.
   */
  async save(answers: Answers, integrity?: Integrity): Promise<SaveResult> {
    const meta = await this.store.get<AttemptStart>('meta');
    if (!meta) return { ok: false, code: 'not_started' };
    if (await this.store.get('final')) return { ok: false, code: 'already_submitted' };
    const t = now();
    if (t > meta.deadline + SAVE_GRACE_SECONDS) return { ok: false, code: 'time_up' };
    const counted = integrity ? raised(await this.events(), integrity) : null;
    await this.store.put({
      answers: cleanAnswers(
        meta.optionOrders ? toPublished(answers, meta.optionOrders) : answers,
        meta.optionCounts,
        meta.answerKinds,
      ),
      ...(counted ? { integrity: counted } : {}),
    });
    const limit = meta.violationLimit;
    if (counted && limit && integrityTotal(counted) >= limit) {
      await this.finish(meta, 'integrity');
      return { ok: true, savedAt: t, deadline: meta.deadline, submitted: true };
    }
    return { ok: true, savedAt: t, deadline: meta.deadline, submitted: false };
  }

  private async events(): Promise<Integrity> {
    return (await this.store.get<Integrity>('integrity')) ?? NO_EVENTS;
  }

  /** The student hands in. Grades once; later calls return the same result. */
  async submit(): Promise<AttemptView | null> {
    const meta = await this.store.get<AttemptStart>('meta');
    if (!meta) return null;
    await this.finish(meta, 'student');
    return this.read();
  }

  override async alarm(): Promise<void> {
    const meta = await this.store.get<AttemptStart>('meta');
    if (!meta) return;
    const final = await this.store.get<AttemptFinal>('final');
    if (!final) {
      if (now() < meta.deadline + SAVE_GRACE_SECONDS) {
        await this.store.setAlarm(gradeTime(meta.deadline) * 1000);
        return;
      }
      await this.finish(meta, 'time');
      return;
    }
    if (!final.recorded) {
      await this.record(meta, final);
      return;
    }
    // Long after the result was recorded: D1 has everything now.
    await this.store.deleteAll();
  }

  private async finish(meta: AttemptStart, by: By): Promise<void> {
    if (await this.store.get('final')) return;
    const key = await getKey(this.env, meta.examId);
    // Another call may have graded while the key was loading.
    if (await this.store.get('final')) return;
    const answers = (await this.store.get<Answers>('answers')) ?? {};
    const score = grade(key?.answers ?? {}, answers, meta.marking);
    const final: AttemptFinal = {
      ...score,
      subjects: key?.subjects ? bySubject(key.answers, answers, key.subjects) : undefined,
      submittedAt: by === 'time' ? meta.deadline : Math.min(now(), meta.deadline),
      submittedBy: by,
      integrity: await this.events(),
      // A deleted exam has no key and no row left to record into.
      recorded: key === null,
    };
    await this.store.put('final', final);
    if (!final.recorded) await this.record(meta, final);
  }

  /** Writes the result to D1 as the student; retries by alarm if D1 is busy. */
  private async record(meta: AttemptStart, final: AttemptFinal): Promise<void> {
    try {
      const answers = (await this.store.get<Answers>('answers')) ?? {};
      const result = {
        status: 'submitted' as const,
        submitted_at: final.submittedAt,
        submitted_by: final.submittedBy,
        score: final.score,
        correct_count: final.correct,
        wrong_count: final.wrong,
        unattempted_count: final.unattempted,
        answers: JSON.stringify(answers),
        breakdown: final.subjects ? JSON.stringify(final.subjects) : null,
        fullscreen_exits: final.integrity?.fullscreenExits ?? 0,
        tab_switches: final.integrity?.tabSwitches ?? 0,
        clipboard_events: final.integrity?.clipboard ?? 0,
      };
      const attemptNo = meta.attemptNo ?? 1;
      await asUserId(this.env, meta.userId, async (db) => {
        const updated = await db.query
          .updateTable('exam_attempts')
          .set(result)
          .where('exam_id', '=', meta.examId)
          .where('user_id', '=', meta.userId)
          .where('attempt_no', '=', attemptNo)
          .executeTakeFirst();
        // The start wrote this object but not the D1 row: write the whole row.
        if (Number(updated.numUpdatedRows) === 0 && meta.schoolId && meta.studentName) {
          await db.query
            .insertInto('exam_attempts')
            .values({
              exam_id: meta.examId,
              user_id: meta.userId,
              attempt_no: attemptNo,
              school_id: meta.schoolId,
              student_name: meta.studentName,
              started_at: meta.startedAt,
              deadline: meta.deadline,
              ...result,
            })
            .onConflict((oc) => oc.doUpdateSet(result))
            .execute();
        }
      });
      await this.store.put('final', { ...final, recorded: true });
      await this.store.setAlarm((now() + KEEP_SECONDS) * 1000);
    } catch (err) {
      log('error', 'exam_record_failed', { examId: meta.examId, ...errorFields(err) });
      await this.store.setAlarm((now() + RETRY_SECONDS + jitter(RETRY_SECONDS)) * 1000);
    }
  }
}

/** When a running attempt grades itself: after the grace, at a random point in the spread. */
function gradeTime(deadline: number): number {
  return deadline + SAVE_GRACE_SECONDS + 1 + jitter(GRADE_SPREAD_SECONDS);
}

/** Each counter at the higher of the stored and the sent value. */
function raised(stored: Integrity, sent: Integrity): Integrity {
  return {
    fullscreenExits: Math.max(stored.fullscreenExits, sent.fullscreenExits),
    tabSwitches: Math.max(stored.tabSwitches, sent.tabSwitches),
    clipboard: Math.max(stored.clipboard, sent.clipboard),
  };
}

function jitter(seconds: number): number {
  return Math.floor(Math.random() * seconds);
}
