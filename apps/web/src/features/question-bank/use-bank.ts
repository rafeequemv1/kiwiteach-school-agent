import { type BankQuestionsQuery, routes } from '@kiwiteach/shared';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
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
