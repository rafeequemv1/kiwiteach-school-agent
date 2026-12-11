import { APP_PATH, ExamCode, normalizeExamCode } from '@kiwiteach/shared';

export const TAKE_PATH = `${APP_PATH}/online-tests`;
export const EXAMS_PATH = `${APP_PATH}/online-exams`;

/** /app/online-tests/<code>[/take|/review[/<attempt>]] → the code, the view and the attempt. */
export function takeTarget(
  path: string,
): { code: string; view: 'lobby' | 'take' | 'review'; attempt?: number } | null {
  const [raw, view, n] = path.slice(TAKE_PATH.length).split('/').filter(Boolean);
  if (!raw) return null;
  const code = normalizeExamCode(decodeURIComponent(raw));
  if (!ExamCode.safeParse(code).success) return null;
  const attempt = Number(n);
  return {
    code,
    view: view === 'take' ? 'take' : view === 'review' ? 'review' : 'lobby',
    ...(Number.isInteger(attempt) && attempt >= 1 && attempt <= 10 ? { attempt } : {}),
  };
}

export const examLink = (code: string) => `${location.origin}${TAKE_PATH}/${code}`;
