import { type BankQuestionsQuery, type FlagReason, routes } from '@kiwiteach/shared';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type * as z from 'zod';
import { api } from '../../lib/api';

export type BankFilters = Omit<z.input<typeof BankQuestionsQuery>, 'cursor' | 'limit'>;

export function useBankChapters(schoolId: string) {
  return useQuery({
    queryKey: ['bank-chapters', schoolId],
    queryFn: ({ signal }) => api(routes.bankChapters, { params: { schoolId }, signal }),
    staleTime: 5 * 60_000,
  });
}

export function useBankQuestions(schoolId: string, filters: BankFilters | null) {
  return useInfiniteQuery({
    queryKey: ['bank-questions', schoolId, filters],
    enabled: filters !== null,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) =>
      api(routes.bankQuestions, {
        params: { schoolId },
        query: { ...(filters as BankFilters), cursor: pageParam, limit: 20 },
        signal,
      }),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    staleTime: 5 * 60_000,
  });
}

/** Report a question for this school, or take the report back. */
export function useReportQuestion(schoolId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      questionId,
      reason,
      on,
    }: {
      questionId: string;
      reason: FlagReason;
      on: boolean;
    }) =>
      on
        ? api(routes.reportQuestion, { params: { schoolId }, body: { questionId, reason } })
        : api(routes.unreportQuestion, { params: { schoolId, questionId, reason } }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['bank-questions', schoolId] }),
  });
}
