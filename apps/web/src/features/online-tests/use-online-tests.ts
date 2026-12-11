import { routes } from '@kiwiteach/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';

/** Students' online tests. Saving and submitting live in use-exam-answers.ts. */

export function useMyExams() {
  return useQuery({
    queryKey: ['my-exams'],
    queryFn: ({ signal }) => api(routes.myExams, { signal }),
  });
}

export function useExamLobby(code: string) {
  return useQuery({
    queryKey: ['exam-lobby', code],
    queryFn: ({ signal }) => api(routes.examLobby, { params: { code }, signal }),
    retry: false,
  });
}

export function useExamSession(code: string) {
  return useQuery({
    queryKey: ['exam-session', code],
    queryFn: ({ signal }) => api(routes.examSession, { params: { code }, signal }),
    // The paper never changes; answers are tracked locally after load.
    staleTime: Number.POSITIVE_INFINITY,
    refetchOnWindowFocus: false,
    retry: 2,
  });
}

export function useStartExam(code: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api(routes.startExam, { params: { code } }),
    onSuccess: (data) => {
      client.setQueryData(['exam-session', code], data);
      void client.invalidateQueries({ queryKey: ['my-exams'] });
    },
  });
}

export function useExamReview(code: string) {
  return useQuery({
    queryKey: ['exam-review', code],
    queryFn: ({ signal }) => api(routes.examReview, { params: { code }, signal }),
    retry: false,
  });
}

/** What a code opens: a test, or a class to join. */
export function useCodeLookup(code: string) {
  return useQuery({
    queryKey: ['code', code],
    queryFn: ({ signal }) => api(routes.lookupCode, { params: { code }, signal }),
    staleTime: 5 * 60_000,
    retry: false,
  });
}

export function useJoinClass(code: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api(routes.joinClass, { params: { code } }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['code', code] });
      void client.invalidateQueries({ queryKey: ['assigned-exams'] });
      void client.invalidateQueries({ queryKey: ['me'] });
    },
  });
}

/** Tests set for the classes this student is in, not yet started. */
export function useAssignedExams() {
  return useQuery({
    queryKey: ['assigned-exams'],
    queryFn: ({ signal }) => api(routes.assignedExams, { signal }),
  });
}
