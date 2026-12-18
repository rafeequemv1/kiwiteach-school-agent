import {
  ADMIN_FIGURE_PATH,
  ApiCallError,
  type QuestionTableQuery,
  type QuestionTableRow,
  routes,
} from '@kiwiteach/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type * as z from 'zod';
import { api } from '../../../lib/api';

/** Data for Admin > Question table: collections and chapters, a page of rows, figures. */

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
