import { APP_PATH } from '@kiwiteach/shared';

export const STUDENTS_PATH = `${APP_PATH}/students`;
export const REPORTS_PATH = `${APP_PATH}/reports`;

/** The path segments after a section's own path, e.g. ['<school>', '<class>']. */
export const segments = (path: string, base: string) =>
  path.slice(base.length).split('/').filter(Boolean);

export const studentReportPath = (schoolId: string, studentId: string) =>
  `${REPORTS_PATH}/${schoolId}/students/${studentId}`;
export const classReportPath = (schoolId: string, classId: string) =>
  `${REPORTS_PATH}/${schoolId}/${classId}`;
