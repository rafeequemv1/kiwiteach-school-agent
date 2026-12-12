import {
  type CreateExamBody,
  type DuplicateExamBody,
  routes,
  type UpdateExamWindowBody,
} from '@kiwiteach/shared';
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import type * as z from 'zod';
import { api } from '../../lib/api';

/** Teachers' online exams. */

export function useOnlineExams(schoolId: string) {
  return useQuery({
    queryKey: ['online-exams', schoolId],
    queryFn: ({ signal }) => api(routes.onlineExams, { params: { schoolId }, signal }),
  });
}

/** Every listed school's online tests at once, for the explorer's "All" filter. */
export function useAllOnlineExams(schoolIds: string[]) {
  return useQueries({
    queries: schoolIds.map((schoolId) => ({
      queryKey: ['online-exams', schoolId],
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        api(routes.onlineExams, { params: { schoolId }, signal }),
    })),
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

/** Delete an online test of any of the person's schools (the explorer's bulk delete). */
export function useDeleteSchoolExam() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (v: { schoolId: string; examId: string }) => api(routes.deleteExam, { params: v }),
    onSuccess: (_, v) => client.invalidateQueries({ queryKey: ['online-exams', v.schoolId] }),
  });
}

/**
 * Changes to any school's published exam: a new window or duration (before it
 * opens), its folder, and a copy with a new code.
 */
export function useExamChanges() {
  const client = useQueryClient();
  const refresh = (schoolId: string) => {
    void client.invalidateQueries({ queryKey: ['online-exams', schoolId] });
    void client.invalidateQueries({ queryKey: ['online-exam', schoolId] });
  };
  const reschedule = useMutation({
    mutationFn: (v: {
      schoolId: string;
      examId: string;
      body: z.input<typeof UpdateExamWindowBody>;
    }) =>
      api(routes.updateExamWindow, {
        params: { schoolId: v.schoolId, examId: v.examId },
        body: v.body,
      }),
    onSuccess: (_, v) => refresh(v.schoolId),
  });
  const move = useMutation({
    mutationFn: (v: { schoolId: string; examIds: string[]; folderId: string | null }) =>
      Promise.all(
        v.examIds.map((examId) =>
          api(routes.moveExam, {
            params: { schoolId: v.schoolId, examId },
            body: { folderId: v.folderId },
          }),
        ),
      ),
    onSuccess: (_, v) => refresh(v.schoolId),
  });
  const duplicate = useMutation({
    mutationFn: (v: {
      schoolId: string;
      examId: string;
      body: z.input<typeof DuplicateExamBody>;
    }) =>
      api(routes.duplicateExam, {
        params: { schoolId: v.schoolId, examId: v.examId },
        body: v.body,
      }),
    onSuccess: (_, v) => refresh(v.schoolId),
  });
  return { reschedule, move, duplicate };
}
