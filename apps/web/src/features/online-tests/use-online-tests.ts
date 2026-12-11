import { ApiCallError, routes } from '@kiwiteach/shared';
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

const START_RETRIES = 3;

export function useStartExam(code: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api(routes.startExam, { params: { code } }),
    // Starting is safe to repeat (the server keeps the first attempt), so ride
    // out a dropped connection or a busy server. Random waits keep a hall of
    // students pressing Start together from retrying in step.
    retry: (failures, err) =>
      failures < START_RETRIES && (!(err instanceof ApiCallError) || err.status >= 500),
    retryDelay: (failures) => Math.min(1000 * 2 ** failures, 8000) * (0.5 + Math.random()),
    onSuccess: (data) => {
      client.setQueryData(['exam-session', code], data);
      void client.invalidateQueries({ queryKey: ['my-exams'] });
    },
  });
}

export function useExamReview(code: string, attempt?: number) {
  return useQuery({
    queryKey: ['exam-review', code, attempt ?? null],
    queryFn: ({ signal }) =>
      api(routes.examReview, { params: { code }, query: { attempt }, signal }),
    retry: false,
  });
}

/** Starts the next attempt (asking twice for the same number returns the same attempt). */
export function useRetakeExam(code: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (attemptNo: number) =>
      api(routes.retakeExam, { params: { code }, body: { attemptNo } }),
    onSuccess: (data) => {
      client.setQueryData(['exam-session', code], data);
      void client.invalidateQueries({ queryKey: ['exam-lobby', code] });
      void client.invalidateQueries({ queryKey: ['my-exams'] });
    },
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
