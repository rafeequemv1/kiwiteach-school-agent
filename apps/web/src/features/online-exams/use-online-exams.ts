import { type CreateExamBody, routes } from '@kiwiteach/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type * as z from 'zod';
import { api } from '../../lib/api';

/** Teachers' online exams. */

export function useOnlineExams(schoolId: string) {
  return useQuery({
    queryKey: ['online-exams', schoolId],
    queryFn: ({ signal }) => api(routes.onlineExams, { params: { schoolId }, signal }),
  });
}

/**
 * Results refresh on their own while the teacher watches, until the exam has
 * closed and every attempt is graded.
 */
export function useExamResults(schoolId: string, examId: string) {
  return useQuery({
    queryKey: ['online-exam', schoolId, examId],
    queryFn: ({ signal }) => api(routes.examResults, { params: { schoolId, examId }, signal }),
    refetchInterval: (query) => {
      const data = query.state.data;
      const settled =
        data &&
        Date.now() / 1000 >= data.exam.closesAt &&
        data.students.every((s) => s.status === 'submitted');
      return settled ? false : 15_000;
    },
  });
}

export function useCreateExam(schoolId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: z.input<typeof CreateExamBody>) =>
      api(routes.createExam, { params: { schoolId }, body }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['online-exams', schoolId] }),
  });
}

export function useDeleteExam(schoolId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (examId: string) => api(routes.deleteExam, { params: { schoolId, examId } }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['online-exams', schoolId] }),
  });
}
