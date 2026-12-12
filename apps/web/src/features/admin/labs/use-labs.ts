import { type EmbeddingSource, routes } from '@kiwiteach/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { api } from '../../../lib/api';

/** Data for Admin → Embeddings and Admin → Quality check. */

const STATS = ['admin-embedding-stats'];

export function useEmbeddingStats() {
  return useQuery({
    queryKey: STATS,
    queryFn: ({ signal }) => api(routes.embeddingStats, { signal }),
  });
}

/**
 * Runs batches until nothing is left, the operator stops it, or a call fails.
 * `call` returns what is still left after its batch.
 */
export function useBatchRunner(call: () => Promise<number>, onBatch?: () => void) {
  const [running, setRunning] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [error, setError] = useState<unknown>(null);
  const stop = useRef(false);
  async function start() {
    stop.current = false;
    setError(null);
    setRunning(true);
    try {
      for (;;) {
        const left = await call();
        setRemaining(left);
        onBatch?.();
        if (left === 0 || stop.current) break;
      }
    } catch (err) {
      setError(err);
    } finally {
      setRunning(false);
    }
  }
  return {
    running,
    remaining,
    error,
    start: () => void start(),
    stop: () => {
      stop.current = true;
    },
  };
}

export function useBackfill(source: EmbeddingSource) {
  const client = useQueryClient();
  return useBatchRunner(
    async () => (await api(routes.embeddingBackfill, { body: { source, batch: 40 } })).remaining,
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
  return useBatchRunner(
    async () =>
      (
        await api(routes.qualityRun, {
          body: { chapterId, batch: 6, since: since.current },
        })
      ).remaining,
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
