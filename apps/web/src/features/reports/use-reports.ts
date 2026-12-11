import { routes } from '@kiwiteach/shared';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';

export function useClassReport(schoolId: string, classId: string) {
  return useQuery({
    queryKey: ['class-report', schoolId, classId],
    queryFn: ({ signal }) => api(routes.classReport, { params: { schoolId, classId }, signal }),
  });
}

export function useStudentReport(schoolId: string, studentId: string) {
  return useQuery({
    queryKey: ['student-report', schoolId, studentId],
    queryFn: ({ signal }) => api(routes.studentReport, { params: { schoolId, studentId }, signal }),
  });
}
