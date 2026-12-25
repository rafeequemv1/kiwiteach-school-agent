import * as z from 'zod';
import type { RouteSpec } from './contract';
import { ANSWER_FIELDS, BankQuestion } from './question-bank';

/**
 * Online exams: a school publishes a class test as a timed exam and shares its
 * code; students join with the code and take it in the browser. Answers are
 * graded on the server, and the answer key never reaches a student before
 * their result is released.
 */

/** Exam codes avoid look-alike characters (no I, L, O, 0, 1). */
export const EXAM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const EXAM_CODE_LENGTH = 10;
export const ExamCode = z.string().regex(/^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{10}$/);

/** "k7q2-m9x4 tp" → "K7Q2M9X4TP". Use it on what a student types. */
export function normalizeExamCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/** "K7Q2M9X4TP" → "K7Q2M-9X4TP", for showing and sharing. */
export function formatExamCode(code: string): string {
  return `${code.slice(0, 5)}-${code.slice(5)}`;
}

export const RESULTS_RELEASE = ['on_submit', 'after_close'] as const;
export const ResultsRelease = z.enum(RESULTS_RELEASE);
export type ResultsRelease = z.infer<typeof ResultsRelease>;

/** Most characters of a typed number. */
export const MAX_TYPED_NUMBER = 16;
/** Most questions one exam may have. */
export const MAX_EXAM_QUESTIONS = 300;

/**
 * Saves arriving this long after a deadline still count (slow networks), so an
 * exam is still running until this long after it closes: the answer key stays
 * hidden and the exam cannot be deleted until then.
 */
export const EXAM_GRACE_SECONDS = 30;

/** True while students may still be writing: from opening until the grace after closing. */
export function examRunning(e: { opensAt: number; closesAt: number }, now: number): boolean {
  return now >= e.opensAt && now < e.closesAt + EXAM_GRACE_SECONDS;
}

const Ok = z.object({ ok: z.literal(true) });
const Seconds = z.number().int().min(0);

/** Most tries a teacher may allow at one exam. */
export const MAX_EXAM_ATTEMPTS = 10;
export const AttemptNo = z.number().int().min(1).max(MAX_EXAM_ATTEMPTS);

/**
 * What the browser counted during an attempt: leaving fullscreen, switching
 * to another tab or window, and copy, cut or paste. Counters only go up.
 */
export const Integrity = z.object({
  fullscreenExits: z.number().int().min(0).max(10_000),
  tabSwitches: z.number().int().min(0).max(10_000),
  clipboard: z.number().int().min(0).max(10_000),
});
export type Integrity = z.infer<typeof Integrity>;
export const integrityTotal = (i: Integrity | null | undefined) =>
  i ? i.fullscreenExits + i.tabSwitches + i.clipboard : 0;

/** Exam rules beyond timing: retakes, fullscreen and the violation limit. */
const ExamRules = {
  /** 1: one official attempt. More lets a student retake while the exam is open. */
  maxAttempts: AttemptNo,
  requireFullscreen: z.boolean(),
  /** Hand the attempt in after this many integrity events; null never does. */
  violationLimit: z.number().int().min(1).max(50).nullable(),
};

// Teachers

export const CreateExamBody = z
  .strictObject({
    testId: z.uuid(),
    name: z.string().trim().min(1).max(200),
    /** Unix seconds. */
    opensAt: Seconds,
    closesAt: Seconds,
    durationMinutes: z.number().int().min(5).max(300),
    marksCorrect: z.number().int().min(1).max(10),
    marksWrong: z.number().int().min(0).max(10),
    /** Give each student the questions in their own order. */
    shuffle: z.boolean(),
    results: ResultsRelease,
    /** Classes whose students see it without the code. */
    classIds: z.array(z.uuid()).max(30).default([]),
    maxAttempts: ExamRules.maxAttempts.default(1),
    requireFullscreen: ExamRules.requireFullscreen.default(false),
    violationLimit: ExamRules.violationLimit.default(null),
    /** Give each student every question's options in their own order (fixed per attempt). */
    shuffleOptions: z.boolean().optional(),
    /** A class test explorer folder to file it in. */
    folderId: z.uuid().nullable().optional(),
  })
  .refine((b) => b.closesAt > b.opensAt, {
    path: ['closesAt'],
    message: 'The exam must close after it opens.',
  });

export const ExamParams = z.object({ schoolId: z.uuid(), examId: z.uuid() });

export const ExamSummary = z.object({
  id: z.string(),
  name: z.string(),
  code: z.string(),
  testId: z.string().nullable(),
  opensAt: z.number(),
  closesAt: z.number(),
  durationMinutes: z.number(),
  marksCorrect: z.number(),
  marksWrong: z.number(),
  shuffle: z.boolean(),
  results: ResultsRelease,
  questionCount: z.number(),
  maxScore: z.number(),
  createdBy: z.string().nullable(),
  createdAt: z.number(),
  /** Students who started, and who have been graded. */
  started: z.number(),
  submitted: z.number(),
  classIds: z.array(z.string()),
  ...ExamRules,
  shuffleOptions: z.boolean().default(false),
  folderId: z.string().nullable().default(null),
});
export type ExamSummary = z.infer<typeof ExamSummary>;
export const ExamsResponse = z.object({ exams: z.array(ExamSummary) });
export const CreateExamResponse = z.object({
  exam: ExamSummary,
  /** Questions of the class test left out because they have no answer key. */
  skipped: z.number(),
});

export const SubmittedBy = z.enum(['student', 'time', 'integrity']);

/** One try by one student, as the teacher sees it. */
export const AttemptResult = z.object({
  attemptNo: z.number(),
  status: z.enum(['in_progress', 'submitted']),
  startedAt: z.number(),
  deadline: z.number(),
  submittedAt: z.number().nullable(),
  submittedBy: SubmittedBy.nullable(),
  score: z.number().nullable(),
  correct: z.number().nullable(),
  wrong: z.number().nullable(),
  unattempted: z.number().nullable(),
  /** Questions with only some of the right options; missing: none. */
  partial: z.number().optional(),
  /** Null until the attempt is graded. */
  integrity: Integrity.nullable(),
});
export type AttemptResult = z.infer<typeof AttemptResult>;

/** A student's latest attempt, with their best score and earlier attempts. */
export const StudentResult = AttemptResult.extend({
  studentName: z.string(),
  attempts: z.number(),
  bestScore: z.number().nullable(),
  /** Earlier attempts, newest first. */
  previous: z.array(AttemptResult),
});
export type StudentResult = z.infer<typeof StudentResult>;

export const QuestionStat = z.object({
  questionId: z.string(),
  /** 1-based, in the exam's own order. */
  number: z.number(),
  questionText: z.string(),
  answered: z.number(),
  correct: z.number(),
});
export type QuestionStat = z.infer<typeof QuestionStat>;

export const ExamResultsResponse = z.object({
  exam: ExamSummary,
  students: z.array(StudentResult),
  /** Roster students of the exam's classes who have not started. */
  notStarted: z.array(
    z.object({ name: z.string(), rollNumber: z.string().nullable(), joined: z.boolean() }),
  ),
  questions: z.array(QuestionStat),
});

// Students

export const CodeParams = z.object({ code: ExamCode });
export const AttemptParams = z.object({ examId: z.uuid() });

export const ExamInfo = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  schoolName: z.string(),
  opensAt: z.number(),
  closesAt: z.number(),
  durationMinutes: z.number(),
  questionCount: z.number(),
  maxScore: z.number(),
  marksCorrect: z.number(),
  marksWrong: z.number(),
  results: ResultsRelease,
  ...ExamRules,
});
export type ExamInfo = z.infer<typeof ExamInfo>;

export const ExamScore = z.object({
  score: z.number(),
  maxScore: z.number(),
  correct: z.number(),
  wrong: z.number(),
  unattempted: z.number(),
  /** Some of the right options and no wrong one: neither right nor wrong. Missing: none. */
  partial: z.number().optional(),
});
export type ExamScore = z.infer<typeof ExamScore>;

export const AttemptStatus = z.object({
  attemptNo: z.number().default(1),
  status: z.enum(['in_progress', 'submitted']),
  startedAt: z.number(),
  deadline: z.number(),
  submittedAt: z.number().nullable(),
  /** Null until the exam's results are released. */
  result: ExamScore.nullable(),
});
export type AttemptStatus = z.infer<typeof AttemptStatus>;

export const ExamLobbyResponse = z.object({
  exam: ExamInfo,
  /** The latest attempt. */
  attempt: AttemptStatus.nullable(),
  /** Every attempt, newest first. */
  attempts: z.array(AttemptStatus).default([]),
  /** The exam is open, the last attempt is handed in, and attempts are left. */
  canRetake: z.boolean().default(false),
  /** Server time, Unix seconds, so the browser can correct its clock. */
  now: z.number(),
});

/** A question as a student sees it during the exam: no answer, no explanation. */
export const PaperQuestion = BankQuestion.omit({ ...ANSWER_FIELDS, topicTag: true });
export type PaperQuestion = z.infer<typeof PaperQuestion>;

const OptionIndex = z.number().int().min(0).max(9);
const QuestionKey = z.string().min(1).max(64);
/** Question id → chosen option index: practice, where every question has one right option. */
export const ChosenOptions = z.record(QuestionKey, OptionIndex);
export type ChosenOptions = z.infer<typeof ChosenOptions>;

/** One answer: an option's index, several indexes (kind multi), or what was typed (kind numeric). */
export const AnswerValue = z.union([
  OptionIndex,
  z.array(OptionIndex).max(10),
  // Half-typed numbers ("-", "2.") may be saved on the way; grading reads whole ones only.
  z
    .string()
    .max(MAX_TYPED_NUMBER)
    .regex(/^-?\d*\.?\d*$/),
]);
export type AnswerValue = z.infer<typeof AnswerValue>;
/** Question id → the student's answer. */
export const Answers = z.record(QuestionKey, AnswerValue);
export type Answers = z.infer<typeof Answers>;

export const ExamSessionResponse = z.object({
  exam: ExamInfo,
  attempt: AttemptStatus,
  /** In this student's order. Empty once the attempt is submitted. */
  questions: z.array(PaperQuestion),
  answers: Answers,
  now: z.number(),
});
export type ExamSessionResponse = z.infer<typeof ExamSessionResponse>;

export const SaveAnswersBody = z.strictObject({
  answers: Answers.refine((a) => Object.keys(a).length <= MAX_EXAM_QUESTIONS),
  attempt: AttemptNo.default(1),
  integrity: Integrity.optional(),
});
export const SaveAnswersResponse = z.object({
  savedAt: z.number(),
  deadline: z.number(),
  /** True when this save reached the violation limit and the attempt was handed in. */
  submitted: z.boolean().default(false),
});
/** Which attempt a submit or review is for; a review without it shows the latest. */
export const AttemptQuery = z.object({
  attempt: z.coerce.number<number>().pipe(AttemptNo).optional(),
});
export const RetakeBody = z.strictObject({ attemptNo: AttemptNo.min(2) });

export const MyExam = z.object({
  exam: ExamInfo,
  /** The latest attempt. */
  attempt: AttemptStatus,
  /** Best released score across attempts. */
  bestScore: z.number().nullable().default(null),
});
export const MyExamsResponse = z.object({ exams: z.array(MyExam), now: z.number() });

export const ReviewQuestion = BankQuestion.extend({
  chosen: AnswerValue.nullable(),
  /** The marks of a numeric or multi question, once its right answer shows. */
  outcome: z
    .object({ state: z.enum(['correct', 'partial', 'wrong', 'skipped']), marks: z.number() })
    .optional(),
});
export type ReviewQuestion = z.infer<typeof ReviewQuestion>;
export const ExamReviewResponse = z.object({
  exam: ExamInfo,
  attemptNo: z.number().default(1),
  result: ExamScore,
  /**
   * When right answers and explanations show, Unix seconds (the close plus
   * the grace). Before then no answer, marks or explanation is sent (null or missing).
   */
  answersAt: z.number(),
  questions: z.array(ReviewQuestion),
});

export const onlineExamRoutes = {
  onlineExams: {
    method: 'GET',
    path: '/api/schools/:schoolId/online-exams',
    response: ExamsResponse,
  },
  createExam: {
    method: 'POST',
    path: '/api/schools/:schoolId/online-exams',
    body: CreateExamBody,
    response: CreateExamResponse,
  },
  examResults: {
    method: 'GET',
    path: '/api/schools/:schoolId/online-exams/:examId',
    response: ExamResultsResponse,
  },
  deleteExam: {
    method: 'DELETE',
    path: '/api/schools/:schoolId/online-exams/:examId',
    response: Ok,
  },
  myExams: { method: 'GET', path: '/api/online-tests', response: MyExamsResponse },
  examLobby: { method: 'GET', path: '/api/online-tests/:code', response: ExamLobbyResponse },
  startExam: {
    method: 'POST',
    path: '/api/online-tests/:code/start',
    response: ExamSessionResponse,
  },
  examSession: {
    method: 'GET',
    path: '/api/online-tests/:code/session',
    response: ExamSessionResponse,
  },
  examReview: {
    method: 'GET',
    path: '/api/online-tests/:code/review',
    query: AttemptQuery,
    response: ExamReviewResponse,
  },
  retakeExam: {
    method: 'POST',
    path: '/api/online-tests/:code/retake',
    body: RetakeBody,
    response: ExamSessionResponse,
  },
  saveAnswers: {
    method: 'POST',
    path: '/api/online-tests/attempts/:examId/answers',
    body: SaveAnswersBody,
    response: SaveAnswersResponse,
  },
  submitExam: {
    method: 'POST',
    path: '/api/online-tests/attempts/:examId/submit',
    query: AttemptQuery,
    response: AttemptStatus,
  },
} as const satisfies Record<string, RouteSpec>;
