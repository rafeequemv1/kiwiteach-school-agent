/**
 * The public website only runs practice sessions, which are scored in the
 * browser. Saved and online exams belong to the signed-in app, so these calls
 * answer with an error here instead of reaching Supabase.
 */
const supabase = {
  rpc: async (_name: string, _args?: Record<string, unknown>) => ({
    data: null as unknown,
    error: { message: 'Online exams are available in the KiwiTeach app.' },
  }),
};

import type { Question } from '../types';

/**
 * Online exams are rows in `public.tests` with `config.mode === 'online'` (legacy: `online-exam`).
 * Paper tests use `config.mode === 'paper'` or omit mode; they must never appear in the student online zone.
 */
export function isOnlineExamAssignment(row: {
  status?: string | null;
  config?: { mode?: string } | null;
}): boolean {
  if (!row || row.status === 'draft') return false;
  const mode = row.config?.mode;
  if (mode === 'paper') return false;
  return mode === 'online' || mode === 'online-exam';
}

/** Strip answers + non-exam metadata before client interactive session. */
export function sanitizeQuestionsForStudentExam(questions: Question[]): Question[] {
  return (questions || []).map((q) => {
    const figureUrl =
      (typeof q.figure_url === 'string' && /^https?:\/\//i.test(q.figure_url.trim())
        ? q.figure_url.trim()
        : undefined) ||
      (typeof q.figureDataUrl === 'string' && /^https?:\/\//i.test(q.figureDataUrl.trim())
        ? q.figureDataUrl.trim()
        : undefined);
    return {
      id: q.id,
      text: q.text,
      type: q.type || 'mcq',
      options: Array.isArray(q.options) ? q.options : [],
      figure_url: figureUrl,
      figureDataUrl: figureUrl,
      optionImageUrls: q.optionImageUrls || q.option_image_urls || undefined,
      option_image_urls: q.optionImageUrls || q.option_image_urls || undefined,
      stemImageUrls: q.stemImageUrls || q.stem_image_urls || undefined,
      stem_image_urls: q.stemImageUrls || q.stem_image_urls || undefined,
      figureLayout: q.figureLayout || q.figure_layout || undefined,
      figure_layout: q.figureLayout || q.figure_layout || undefined,
      columnA: q.columnA || q.column_a,
      columnB: q.columnB || q.column_b,
      correctIndex: -1,
      explanation: '',
      difficulty: q.difficulty || 'Medium',
      correctMatches: undefined,
    };
  });
}

export type SubmitAttemptResult = {
  attempt_id: string;
  score: number;
  max_score: number;
  correct_count: number;
  wrong_count: number;
  unanswered_count: number;
  attempted_count: number;
  question_count: number;
  status?: string;
};

export type OnlineExamAvailability = 'upcoming' | 'live' | 'ended';

export type OnlineExamListItem = {
  id: string;
  name: string;
  questionCount: number;
  scheduledAt: string | null;
  status: string | null;
  config: {
    mode: 'online';
    duration: number;
    releaseAnswers: boolean;
    strictCommonEnd: boolean;
    graceSeconds: number;
    allowLateJoin: boolean;
    allowRetakes: boolean;
  };
  serverNow: string;
  availability: OnlineExamAvailability;
  attemptId: string | null;
  attemptStatus: string | null;
  startedAt: string | null;
  endsAt: string | null;
  draftUpdatedAt: string | null;
  submittedAt: string | null;
};

export type OnlineExamStartResult = {
  attemptId: string;
  testId: string;
  topic: string;
  questions: Question[];
  answersDraft: Record<number, number>;
  serverNow: string;
  scheduledAt: string | null;
  startedAt: string;
  endsAt: string;
  graceSeconds: number;
  status: string;
};

function normalizeAnswerDraft(raw: unknown): Record<number, number> {
  const out: Record<number, number> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    const idx = Number(key);
    const selected = Number(value);
    if (Number.isInteger(idx) && idx >= 0 && Number.isInteger(selected) && selected >= 0) {
      out[idx] = selected;
    }
  }
  return out;
}

function answersToPayload(
  answersByIndex: Record<number, number | undefined>,
  questionCount?: number,
): Record<string, number | null> {
  const payload: Record<string, number | null> = {};
  const keys = Object.keys(answersByIndex)
    .map(Number)
    .filter((n) => Number.isInteger(n) && n >= 0);
  const n = Math.max(0, questionCount ?? (keys.length ? Math.max(...keys) + 1 : 0));
  for (let i = 0; i < n; i++) {
    const v = answersByIndex[i];
    payload[String(i)] = v === undefined || v === null ? null : v;
  }
  return payload;
}

function normalizeSubmitResult(data: unknown, rpcName: string): SubmitAttemptResult {
  const row = data as Record<string, unknown> | null;
  if (!row || typeof row.attempt_id !== 'string') {
    throw new Error(`Invalid response from ${rpcName}`);
  }
  return {
    attempt_id: row.attempt_id as string,
    score: Number(row.score ?? 0),
    max_score: Number(row.max_score ?? 0),
    correct_count: Number(row.correct_count ?? 0),
    wrong_count: Number(row.wrong_count ?? 0),
    unanswered_count: Number(row.unanswered_count ?? 0),
    attempted_count: Number(row.attempted_count ?? 0),
    question_count: Number(row.question_count ?? 0),
    status: typeof row.status === 'string' ? row.status : undefined,
  };
}

export async function submitTestAttempt(
  testId: string,
  answersByIndex: Record<number, number | undefined>,
  questionCount: number,
  durationSeconds?: number | null,
): Promise<SubmitAttemptResult> {
  const payload = answersToPayload(answersByIndex, questionCount);

  const { data, error } = await supabase.rpc('submit_test_attempt', {
    p_test_id: testId,
    p_answers: payload,
    p_duration_seconds: durationSeconds ?? null,
  });

  if (error) throw new Error(error.message || 'Failed to save exam result');
  return normalizeSubmitResult(data, 'submit_test_attempt');
}

export async function listStudentOnlineExams(): Promise<OnlineExamListItem[]> {
  const { data, error } = await supabase.rpc('student_online_exam_list');
  if (error) throw new Error(error.message || 'Could not load online exams');
  return ((data || []) as Record<string, unknown>[])
    .map((row) => {
      const cfg = (row.config && typeof row.config === 'object' ? row.config : {}) as Record<
        string,
        unknown
      >;
      const availability = String(row.availability || 'ended') as OnlineExamAvailability;
      return {
        id: String(row.id || ''),
        name: String(row.name || 'Online test'),
        questionCount: Number(row.question_count ?? 0),
        scheduledAt: typeof row.scheduled_at === 'string' ? row.scheduled_at : null,
        status: typeof row.status === 'string' ? row.status : null,
        config: {
          mode: 'online' as const,
          duration: Number(cfg.duration ?? 60),
          releaseAnswers: Boolean(cfg.releaseAnswers),
          strictCommonEnd: cfg.strictCommonEnd !== false,
          graceSeconds: Number(cfg.graceSeconds ?? 30),
          allowLateJoin: cfg.allowLateJoin !== false,
          allowRetakes: Boolean(cfg.allowRetakes),
        },
        serverNow: String(row.server_now || new Date().toISOString()),
        availability:
          availability === 'upcoming' || availability === 'live' || availability === 'ended'
            ? availability
            : 'ended',
        attemptId: typeof row.attempt_id === 'string' ? row.attempt_id : null,
        attemptStatus: typeof row.attempt_status === 'string' ? row.attempt_status : null,
        startedAt: typeof row.started_at === 'string' ? row.started_at : null,
        endsAt: typeof row.ends_at === 'string' ? row.ends_at : null,
        draftUpdatedAt: typeof row.draft_updated_at === 'string' ? row.draft_updated_at : null,
        submittedAt: typeof row.submitted_at === 'string' ? row.submitted_at : null,
      };
    })
    .filter((row) => row.id);
}

export async function startOnlineExamAttempt(testId: string): Promise<OnlineExamStartResult> {
  const { data, error } = await supabase.rpc('start_online_exam', { p_test_id: testId });
  if (error) throw new Error(error.message || 'Could not start online exam');
  const row = data as Record<string, unknown> | null;
  if (!row || typeof row.attempt_id !== 'string') {
    throw new Error('Invalid response from start_online_exam');
  }
  return {
    attemptId: row.attempt_id,
    testId: String(row.test_id || testId),
    topic: String(row.topic || 'Online test'),
    questions: sanitizeQuestionsForStudentExam(
      Array.isArray(row.questions) ? (row.questions as Question[]) : [],
    ),
    answersDraft: normalizeAnswerDraft(row.answers_draft),
    serverNow: String(row.server_now || new Date().toISOString()),
    scheduledAt: typeof row.scheduled_at === 'string' ? row.scheduled_at : null,
    startedAt: String(row.started_at || new Date().toISOString()),
    endsAt: String(row.ends_at || new Date().toISOString()),
    graceSeconds: Number(row.grace_seconds ?? 30),
    status: String(row.status || 'in_progress'),
  };
}

export async function saveOnlineExamDraft(
  attemptId: string,
  answersByIndex: Record<number, number | undefined>,
  questionCount?: number,
  events: Array<Record<string, unknown>> = [],
): Promise<void> {
  const { error } = await supabase.rpc('save_online_exam_draft', {
    p_attempt_id: attemptId,
    p_answers: answersToPayload(answersByIndex, questionCount),
    p_events: events,
  });
  if (error) throw new Error(error.message || 'Could not autosave exam');
}

export async function submitOnlineExamAttempt(
  attemptId: string,
  answersByIndex: Record<number, number | undefined>,
  questionCount: number,
  auto = false,
): Promise<SubmitAttemptResult> {
  const { data, error } = await supabase.rpc('submit_online_exam_attempt', {
    p_attempt_id: attemptId,
    p_answers: answersToPayload(answersByIndex, questionCount),
    p_auto: auto,
  });
  if (error) throw new Error(error.message || 'Failed to save exam result');
  return normalizeSubmitResult(data, 'submit_online_exam_attempt');
}

export type StudentExamSolutionsResult = {
  topic: string;
  questions: Question[];
  showAnswers: boolean;
};

export async function fetchStudentExamSolutions(
  testId: string,
): Promise<StudentExamSolutionsResult> {
  const { data, error } = await supabase.rpc('student_get_online_exam_solutions', {
    p_test_id: testId,
  });
  if (error) throw new Error(error.message || 'Could not load solutions');
  const row = data as Record<string, unknown> | null;
  if (!row || typeof row.name !== 'string') {
    throw new Error('Invalid response from student_get_online_exam_solutions');
  }
  return {
    topic: row.name,
    questions: Array.isArray(row.questions) ? (row.questions as Question[]) : [],
    showAnswers: Boolean(row.showAnswers),
  };
}

export async function setStudentClass(classId: string): Promise<void> {
  const { error } = await supabase.rpc('set_student_class', { p_class_id: classId });
  if (error) throw new Error(error.message || 'Could not save class');
}

/** Teacher (class owner) or developer assigns a registered student to a class. */
export async function teacherSetStudentClass(studentId: string, classId: string): Promise<void> {
  const { error } = await supabase.rpc('teacher_set_student_class', {
    p_student_id: studentId,
    p_class_id: classId,
  });
  if (error) throw new Error(error.message || 'Could not assign class');
}

/** Teacher (institute owner) or developer assigns a registered student’s school/campus. */
export async function teacherSetStudentInstitute(
  studentId: string,
  instituteId: string,
): Promise<void> {
  const { error } = await supabase.rpc('teacher_set_student_institute', {
    p_student_id: studentId,
    p_institute_id: instituteId,
  });
  if (error) throw new Error(error.message || 'Could not assign institute');
}
