import { ApiCallError, type EmbeddingSource, routes, type StartBgJobBody } from '@kiwiteach/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type * as z from 'zod';
import { api } from '../../../lib/api';

/** Data for Admin → Embeddings and Admin → Quality check. */

const STATS = ['admin-embedding-stats'];
type StartBgJob = z.input<typeof StartBgJobBody>;

export function useEmbeddingStats() {
  return useQuery({
    queryKey: STATS,
    queryFn: ({ signal }) => api(routes.embeddingStats, { signal }),
  });
}

/** How often the page looks at a background job while it runs. */
const POLL_MS = 2000;

/**
 * A background job on the server (jobs/runner.ts in the API): it runs in
 * chunks by itself, so closing the page does not stop it. The page starts
 * it, polls its progress while it runs, and can stop it.
 */
export function useBgJob(jobId: string, body: () => StartBgJob, onProgress?: () => void) {
  const client = useQueryClient();
  const key = ['admin-bg-job', jobId];
  const status = useQuery({
    queryKey: key,
    queryFn: async ({ signal }) => {
      const res = await api(routes.bgJob, { params: { jobId }, signal });
      onProgress?.();
      return res;
    },
    refetchInterval: (q) => (q.state.data?.job?.status === 'running' ? POLL_MS : false),
  });
  const start = useMutation({
    mutationFn: () => api(routes.bgJobStart, { body: body() }),
    onSuccess: (res) => client.setQueryData(key, res),
  });
  const stop = useMutation({
    mutationFn: () => api(routes.bgJobCancel, { params: { jobId } }),
    onSuccess: (res) => client.setQueryData(key, res),
  });
  const job = status.data?.job ?? null;
  const ended =
    job?.status === 'paused'
      ? new ApiCallError(503, 'ai_platform_limit', job.error ?? '')
      : job?.status === 'failed'
        ? new ApiCallError(500, 'job_failed', job.error ?? '')
        : null;
  return {
    running: job?.status === 'running',
    remaining: job?.remaining ?? null,
    error: start.error ?? stop.error ?? ended,
    start: () => start.mutate(),
    stop: () => stop.mutate(),
  };
}

export function useBackfill(source: EmbeddingSource) {
  const client = useQueryClient();
  return useBgJob(
    `embed.${source}`,
    () => ({ kind: 'embed', source }),
    () => void client.invalidateQueries({ queryKey: STATS }),
  );
}

export function useSimilar(
  questionId: string,
  source: EmbeddingSource,
  where: EmbeddingSource | 'all',
) {
  return useQuery({
    queryKey: ['admin-embedding-similar', questionId, source, where],
    enabled: questionId.length > 0,
    retry: false,
    queryFn: ({ signal }) =>
      api(routes.embeddingSimilar, {
        query: { questionId, source, in: where, limit: 12 },
        signal,
      }),
  });
}

export function useNearDuplicates(chapterId: string | null, threshold: number) {
  return useQuery({
    queryKey: ['admin-near-duplicates', chapterId, threshold],
    enabled: chapterId !== null,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) =>
      api(routes.embeddingNearDuplicates, {
        query: { chapterId: chapterId ?? '', threshold },
        signal,
      }),
  });
}

export function useEmbeddingMap(kbId: string | null, subjectName: string | null) {
  return useQuery({
    queryKey: ['admin-embedding-map', kbId, subjectName],
    enabled: kbId !== null && subjectName !== null,
    queryFn: ({ signal }) =>
      api(routes.embeddingMap, {
        query: { kbId: kbId ?? '', subjectName: subjectName ?? '' },
        signal,
      }),
  });
}

const QUALITY = 'admin-quality';

export function useQualityFindings(
  chapterId: string | null,
  status: 'open' | 'fixed' | 'dismissed',
  since: number | undefined,
) {
  return useQuery({
    queryKey: [QUALITY, chapterId, status, since],
    enabled: chapterId !== null,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) =>
      api(routes.qualityChapter, {
        query: { chapterId: chapterId ?? '', status, since },
        signal,
      }),
  });
}

/** `since` is read when each batch starts, so "check all again" can set it just before. */
export function useQualityRun(chapterId: string, since: { current: number | undefined }) {
  const client = useQueryClient();
  return useBgJob(
    `quality.${chapterId}`,
    () => ({ kind: 'quality', chapterId, since: since.current }),
    () => void client.invalidateQueries({ queryKey: [QUALITY] }),
  );
}

export function useResolveFinding() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'open' | 'fixed' | 'dismissed' }) =>
      api(routes.qualityResolve, { params: { findingId: id }, body: { status } }),
    onSuccess: () => client.invalidateQueries({ queryKey: [QUALITY] }),
  });
}

export function useQualityQuestion(questionId: string | null) {
  return useQuery({
    queryKey: ['admin-quality-question', questionId],
    enabled: questionId !== null,
    queryFn: ({ signal }) =>
      api(routes.qualityQuestion, { params: { questionId: questionId ?? '' }, signal }),
  });
}
