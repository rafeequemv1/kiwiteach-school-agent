import {
  type RefEditBody,
  type RefImportBody,
  type RefImportRow,
  type RefListQuery,
  routes,
} from '@kiwiteach/shared';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type * as z from 'zod';
import { api } from '../../../lib/api';
import { importChunks } from '../tools/check';

/** Data for the operators' reference question bank (decision 0023). */

export type RefFilters = Omit<z.input<typeof RefListQuery>, 'cursor' | 'limit'>;

export function useRefFacets() {
  return useQuery({
    queryKey: ['admin-ref-facets'],
    queryFn: ({ signal }) => api(routes.refFacets, { signal }),
  });
}

export function useRefList(filters: RefFilters) {
  return useInfiniteQuery({
    queryKey: ['admin-refs', filters],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) =>
      api(routes.refList, { query: { ...filters, cursor: pageParam }, signal }),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

function useRefresh() {
  const client = useQueryClient();
  return () => {
    void client.invalidateQueries({ queryKey: ['admin-refs'] });
    void client.invalidateQueries({ queryKey: ['admin-ref-facets'] });
  };
}

type ImportInput = Omit<z.input<typeof RefImportBody>, 'rows'> & { rows: RefImportRow[] };

/** Imports in requests the API accepts (50 rows, about 48 KB each), reporting progress. */
export function useRefImport() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async ({
      input,
      onProgress,
    }: {
      input: ImportInput;
      onProgress: (done: number, total: number) => void;
    }) => {
      const chunks = importChunks(input.rows);
      let inserted = 0;
      let skippedDuplicates = 0;
      const ids: string[] = [];
      for (const [i, rows] of chunks.entries()) {
        const res = await api(routes.refImport, { body: { ...input, rows } });
        inserted += res.inserted;
        skippedDuplicates += res.skippedDuplicates;
        ids.push(...res.ids);
        onProgress(i + 1, chunks.length);
      }
      return { inserted, skippedDuplicates, ids };
    },
    onSettled: refresh,
  });
}

export function useRefEdit() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: z.input<typeof RefEditBody> }) =>
      api(routes.refEdit, { params: { refId: id }, body }),
    onSuccess: refresh,
  });
}

export function useRefDelete() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: string) => api(routes.refDelete, { params: { refId: id } }),
    onSuccess: refresh,
  });
}

export function useRefPromote() {
  const refresh = useRefresh();
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, chapterId }: { id: string; chapterId: string }) =>
      api(routes.refPromote, { params: { refId: id }, body: { chapterId } }),
    onSuccess: () => {
      refresh();
      void client.invalidateQueries({ queryKey: ['content-syllabus'] });
    },
  });
}

export function useRefDraft() {
  return useMutation({
    mutationFn: (id: string) => api(routes.refDraftSimilar, { params: { refId: id } }),
  });
}
