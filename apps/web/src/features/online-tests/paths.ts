import { APP_PATH, ExamCode, normalizeExamCode } from '@kiwiteach/shared';

export const TAKE_PATH = `${APP_PATH}/online-tests`;
export const EXAMS_PATH = `${APP_PATH}/online-exams`;

/** /app/online-tests/<code>[/take|/review] → the code and the view. */
export function takeTarget(
  path: string,
): { code: string; view: 'lobby' | 'take' | 'review' } | null {
  const [raw, view] = path.slice(TAKE_PATH.length).split('/').filter(Boolean);
  if (!raw) return null;
  const code = normalizeExamCode(decodeURIComponent(raw));
  if (!ExamCode.safeParse(code).success) return null;
  return { code, view: view === 'take' ? 'take' : view === 'review' ? 'review' : 'lobby' };
}

export const examLink = (code: string) => `${location.origin}${TAKE_PATH}/${code}`;
