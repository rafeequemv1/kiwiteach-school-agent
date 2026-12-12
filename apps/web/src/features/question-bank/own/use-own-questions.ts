import { type OwnQuestionBody, type OwnQuestionsQuery, routes } from '@kiwiteach/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type * as z from 'zod';
import { api } from '../../../lib/api';

/** The school's own questions (Question bank > Browse > Our questions). */

export type OwnFilters = z.input<typeof OwnQuestionsQuery>;
export type OwnBody = z.input<typeof OwnQuestionBody>;
const KEY = 'own-questions';

export function useOwnQuestions(schoolId: string, filters: OwnFilters) {
  return useQuery({
    queryKey: [KEY, schoolId, filters],
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) =>
      api(routes.ownQuestions, { params: { schoolId }, query: filters, signal }),
  });
}

export function useOwnQuestion(schoolId: string, questionId: string | null) {
  return useQuery({
    queryKey: [KEY, schoolId, 'one', questionId],
    enabled: questionId !== null,
    queryFn: ({ signal }) =>
      api(routes.ownQuestion, { params: { schoolId, questionId: questionId ?? '' }, signal }),
  });
}

function useRefresh(schoolId: string) {
  const client = useQueryClient();
  return () => {
    void client.invalidateQueries({ queryKey: [KEY, schoolId] });
    void client.invalidateQueries({ queryKey: ['class-tests', schoolId] });
    void client.invalidateQueries({ queryKey: ['class-test', schoolId] });
  };
}

export function useSaveOwnQuestion(schoolId: string) {
  const refresh = useRefresh(schoolId);
  return useMutation({
    mutationFn: ({ id, body }: { id: string | null; body: OwnBody }) =>
      id
        ? api(routes.updateOwnQuestion, { params: { schoolId, questionId: id }, body })
        : api(routes.createOwnQuestion, { params: { schoolId }, body }),
    onSuccess: refresh,
  });
}

export function useDeleteOwnQuestion(schoolId: string) {
  const refresh = useRefresh(schoolId);
  return useMutation({
    mutationFn: ({ id, force }: { id: string; force: boolean }) =>
      api(routes.deleteOwnQuestion, {
        params: { schoolId, questionId: id },
        query: force ? { force: 'true' } : {},
      }),
    onSuccess: refresh,
  });
}

export function useAddOwnToTest(schoolId: string) {
  const refresh = useRefresh(schoolId);
  return useMutation({
    mutationFn: ({ testId, questionIds }: { testId: string; questionIds: string[] }) =>
      api(routes.addOwnQuestionsToTest, { params: { schoolId, testId }, body: { questionIds } }),
    onSuccess: refresh,
  });
}
