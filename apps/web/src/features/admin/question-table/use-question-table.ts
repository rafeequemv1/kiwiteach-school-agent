import {
  ADMIN_FIGURE_PATH,
  ApiCallError,
  type EnrichField,
  type EnrichScope,
  enrichJobId,
  type QuestionTableQuery,
  type QuestionTableRow,
  routes,
} from '@kiwiteach/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type * as z from 'zod';
import { api } from '../../../lib/api';

/** Data for Admin > Question table: collections and chapters, a page of rows, figures, enrichment. */

export type TableFilters = z.input<typeof QuestionTableQuery>;
const ROWS = 'admin-question-table';

export function useCollections() {
  return useQuery({
    queryKey: ['admin-content-collections'],
    queryFn: ({ signal }) => api(routes.contentCollections, { signal }),
  });
}

/** A collection's chapters (with their topics), for filters and the chapter picker. */
export function useCollectionChapters(kbId: string | null) {
  return useQuery({
    queryKey: ['admin-syllabus', kbId],
    enabled: !!kbId,
    queryFn: ({ signal }) => api(routes.syllabus, { query: { kbId: kbId ?? '' }, signal }),
  });
}

export function useQuestionTable(filters: TableFilters | null) {
  return useQuery({
    queryKey: [ROWS, filters],
    enabled: filters !== null,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => api(routes.questionTable, { query: filters ?? {}, signal }),
  });
}

/** After a change, refresh the table (the row's new state comes back from the API). */
export function useRefreshTable() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: [ROWS] });
}

/** Sends a new figure (already cropped) as the request body. */
export async function uploadFigure(questionId: string, file: Blob): Promise<QuestionTableRow> {
  const res = await fetch(
    ADMIN_FIGURE_PATH.replace(':questionId', encodeURIComponent(questionId)),
    {
      method: 'POST',
      headers: { 'content-type': file.type },
      body: file,
      credentials: 'same-origin',
    },
  );
  const json = (await res.json()) as {
    row?: QuestionTableRow;
    error?: { code: string; message: string };
  };
  if (!res.ok || !json.row) {
    throw new ApiCallError(res.status, json.error?.code ?? 'error', json.error?.message ?? '');
  }
  return json.row;
}

export function useFigure(questionId: string) {
  const refresh = useRefreshTable();
  const upload = useMutation({
    mutationFn: (file: Blob) => uploadFigure(questionId, file),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: () => api(routes.removeQuestionFigure, { params: { questionId } }),
    onSuccess: refresh,
  });
  return { upload, remove };
}

export function useEnrichPreview() {
  return useMutation({
    mutationFn: (body: { scope: EnrichScope; fields: EnrichField[]; sample: number }) =>
      api(routes.enrichPreview, { body }),
  });
}

const POLL_MS = 2000;

/** The enrichment job for a scope: its status (polled while it runs), start and stop. */
export function useEnrichJob(scope: EnrichScope | null) {
  const client = useQueryClient();
  const jobId = scope ? enrichJobId(scope) : '';
  const key = ['admin-bg-job', jobId];
  const status = useQuery({
    queryKey: key,
    enabled: !!scope,
    queryFn: ({ signal }) => api(routes.bgJob, { params: { jobId }, signal }),
    refetchInterval: (q) => (q.state.data?.job?.status === 'running' ? POLL_MS : false),
  });
  const log = useQuery({
    queryKey: ['admin-enrich-log', jobId, status.data?.job?.done ?? 0],
    enabled: !!scope,
    queryFn: ({ signal }) => api(routes.enrichLog, { query: { jobId, limit: 100 }, signal }),
  });
  const start = useMutation({
    mutationFn: (fields: EnrichField[]) =>
      api(routes.bgJobStart, {
        body: { kind: 'enrich', scope: scope ?? { chapterId: '' }, fields },
      }),
    onSuccess: (res) => client.setQueryData(key, res),
  });
  const stop = useMutation({
    mutationFn: () => api(routes.bgJobCancel, { params: { jobId } }),
    onSuccess: (res) => client.setQueryData(key, res),
  });
  return { job: status.data?.job ?? null, log: log.data?.entries ?? [], start, stop };
}
