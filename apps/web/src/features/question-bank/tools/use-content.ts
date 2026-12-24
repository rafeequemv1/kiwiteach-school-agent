import { type PyqBody, type PyqQuery, type RetireBody, routes } from '@kiwiteach/shared';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type * as z from 'zod';
import { api } from '../../../lib/api';

/** Data for the operators' content tools (decision 0016). */

export function useCollections() {
  return useQuery({
    queryKey: ['content-collections'],
    queryFn: ({ signal }) => api(routes.contentCollections, { signal }),
  });
}

export function useSyllabus(kbId: string | null) {
  return useQuery({
    queryKey: ['content-syllabus', kbId],
    enabled: kbId !== null,
    queryFn: ({ signal }) => api(routes.syllabus, { query: { kbId: kbId ?? '' }, signal }),
  });
}

/** Past papers not published yet. */
export function usePaperDrafts() {
  return useQuery({
    queryKey: ['paper-drafts'],
    queryFn: ({ signal }) => api(routes.paperDrafts, { signal }),
  });
}

/** Everything a change to the bank may have made stale. */
function useRefreshBank() {
  const client = useQueryClient();
  return () => {
    for (const key of [
      'content-syllabus',
      'content-retired',
      'content-duplicates',
      'admin-flags',
    ]) {
      void client.invalidateQueries({ queryKey: [key] });
    }
  };
}

export function useRetire() {
  const refresh = useRefreshBank();
  return useMutation({
    mutationFn: (body: z.input<typeof RetireBody>) => api(routes.retireQuestions, { body }),
    onSuccess: refresh,
  });
}

export function useRestore() {
  const refresh = useRefreshBank();
  return useMutation({
    mutationFn: (questionIds: string[]) => api(routes.restoreQuestions, { body: { questionIds } }),
    onSuccess: refresh,
  });
}

export function useRetired(kbId: string | null) {
  return useInfiniteQuery({
    queryKey: ['content-retired', kbId],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) =>
      api(routes.retiredQuestions, {
        query: { ...(kbId && { kbId }), cursor: pageParam },
        signal,
      }),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

export function useDuplicates(kbId: string) {
  return useQuery({
    queryKey: ['content-duplicates', kbId],
    queryFn: ({ signal }) => api(routes.duplicateQuestions, { query: { kbId }, signal }),
  });
}

export function useIndexHashes(kbId: string) {
  const client = useQueryClient();
  return useMutation({
    /** Indexes the whole collection, a batch per request. */
    mutationFn: async (onProgress: (remaining: number) => void) => {
      for (let i = 0; i < 500; i++) {
        const { remaining, indexed } = await api(routes.indexStemHashes, { body: { kbId } });
        onProgress(remaining);
        if (remaining === 0 || indexed === 0) return;
      }
    },
    onSettled: () => client.invalidateQueries({ queryKey: ['content-duplicates', kbId] }),
  });
}

export function usePyqFacets() {
  return useQuery({
    queryKey: ['admin-pyq-facets'],
    queryFn: ({ signal }) => api(routes.pyqFacets, { signal }),
  });
}

export type PyqFilters = Omit<z.input<typeof PyqQuery>, 'cursor' | 'limit'>;

export function usePyqList(filters: PyqFilters) {
  return useInfiniteQuery({
    queryKey: ['admin-pyq', filters],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) =>
      api(routes.pyqList, { query: { ...filters, cursor: pageParam }, signal }),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

export function useSavePyq() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string | null; body: z.input<typeof PyqBody> }) =>
      id ? api(routes.editPyq, { params: { pyqId: id }, body }) : api(routes.createPyq, { body }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['admin-pyq'] });
      void client.invalidateQueries({ queryKey: ['admin-pyq-facets'] });
    },
  });
}

/** Syllabus changes: each refreshes the collection's chapters afterwards. */
export function useSyllabusChange<T>(run: (input: T) => Promise<unknown>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: () => client.invalidateQueries({ queryKey: ['content-syllabus'] }),
  });
}

export function useSuggest() {
  return useMutation({
    mutationFn: ({ questionId, kind }: { questionId: string; kind: 'explanation' | 'meta' }) =>
      api(routes.suggestForQuestion, { params: { questionId }, body: { kind } }),
  });
}
