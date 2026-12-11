import { type EditReviewBody, routes, type SubmitReviewBody } from '@kiwiteach/shared';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import type * as z from 'zod';
import { api } from '../../lib/api';

export function useReviewChapters() {
  return useQuery({
    queryKey: ['review-chapters'],
    queryFn: ({ signal }) => api(routes.reviewChapters, { signal }),
  });
}

export function useReviewQueue(chapterId: string | null, cursor: string | undefined) {
  return useQuery({
    queryKey: ['review-queue', chapterId, cursor],
    enabled: chapterId !== null,
    queryFn: ({ signal }) =>
      api(routes.reviewQueue, { query: { chapterId: chapterId ?? '', cursor }, signal }),
  });
}

export function useSubmitReview() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: z.input<typeof SubmitReviewBody>) => api(routes.submitReview, { body }),
    onSettled: () => {
      void client.invalidateQueries({ queryKey: ['review-chapters'] });
      void client.invalidateQueries({ queryKey: ['review-mine'] });
    },
  });
}

export function useMyReviews(chapterId: string | undefined) {
  return useInfiniteQuery({
    queryKey: ['review-mine', chapterId],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) =>
      api(routes.myReviews, { query: { chapterId, cursor: pageParam }, signal }),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

export function useEditReview() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ markId, body }: { markId: string; body: z.input<typeof EditReviewBody> }) =>
      api(routes.editReview, { params: { markId }, body }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['review-mine'] }),
  });
}

/**
 * Active time on one question, as the old reviewer timer counted it: it runs
 * only while the tab is visible, and starts again for each new question.
 */
export function useActiveTime(key: string | null) {
  const [elapsed, setElapsed] = useState(0);
  const [hidden, setHidden] = useState(() => document.hidden);
  const state = useRef({ total: 0, since: Date.now(), startedAt: Date.now() });

  useEffect(() => {
    void key;
    state.current = { total: 0, since: Date.now(), startedAt: Date.now() };
    setElapsed(0);
  }, [key]);

  useEffect(() => {
    const onVisibility = () => {
      const s = state.current;
      if (document.hidden) s.total += Date.now() - s.since;
      else s.since = Date.now();
      setHidden(document.hidden);
    };
    const tick = setInterval(() => {
      const s = state.current;
      setElapsed(s.total + (document.hidden ? 0 : Date.now() - s.since));
    }, 250);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(tick);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return { elapsedMs: elapsed, startedAt: state.current.startedAt, hidden };
}
