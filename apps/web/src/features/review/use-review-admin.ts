import {
  type AdminEditQuestionBody,
  type AdminReviewsQuery,
  type RecordPayoutBody,
  routes,
} from '@kiwiteach/shared';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type * as z from 'zod';
import { api } from '../../lib/api';

export type AdminFilters = Omit<z.input<typeof AdminReviewsQuery>, 'cursor' | 'limit'>;

export function useAdminReviews(filters: AdminFilters) {
  return useInfiniteQuery({
    queryKey: ['admin-reviews', filters],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) =>
      api(routes.adminReviews, { query: { ...filters, cursor: pageParam }, signal }),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

export function useResolveReview() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      markId,
      status,
    }: {
      markId: string;
      status: 'open' | 'approved' | 'dismissed';
    }) => api(routes.resolveReview, { params: { markId }, body: { status } }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['admin-reviews'] });
      void client.invalidateQueries({ queryKey: ['admin-reviewers'] });
    },
  });
}

export function useAdminEditQuestion() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      questionId,
      body,
    }: {
      questionId: string;
      body: z.input<typeof AdminEditQuestionBody>;
    }) => api(routes.adminEditQuestion, { params: { questionId }, body }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['admin-reviews'] }),
  });
}

export function useAdminReviewers() {
  return useQuery({
    queryKey: ['admin-reviewers'],
    queryFn: ({ signal }) => api(routes.adminReviewers, { signal }),
  });
}

export function usePayouts(userId: string) {
  return useQuery({
    queryKey: ['admin-payouts', userId],
    queryFn: ({ signal }) => api(routes.reviewerPayouts, { params: { userId }, signal }),
  });
}

export function useRecordPayout(userId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: z.input<typeof RecordPayoutBody>) =>
      api(routes.recordPayout, { params: { userId }, body }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['admin-payouts', userId] });
      void client.invalidateQueries({ queryKey: ['admin-reviewers'] });
    },
  });
}

export function useQuestionReports() {
  return useQuery({
    queryKey: ['admin-question-reports'],
    queryFn: ({ signal }) => api(routes.questionReports, { signal }),
  });
}

export function useDismissReports() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (questionId: string) => api(routes.dismissReports, { params: { questionId } }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['admin-question-reports'] }),
  });
}
