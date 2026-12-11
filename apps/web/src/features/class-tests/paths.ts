import { APP_PATH } from '@kiwiteach/shared';

export const TESTS_PATH = `${APP_PATH}/paper-tests`;

/** /app/paper-tests/<school>/<test>/print shows the printable paper, without the app frame. */
export function printTarget(path: string): { schoolId: string; testId: string } | null {
  const [schoolId, testId, print] = path.slice(TESTS_PATH.length).split('/').filter(Boolean);
  return schoolId && testId && print === 'print' ? { schoolId, testId } : null;
}
