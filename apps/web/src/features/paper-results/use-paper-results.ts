import {
  type Marking,
  type PaperResultsResponse,
  type ResultRow,
  routes,
  type SaveResultsResponse,
  type SetCode,
} from '@kiwiteach/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { inParts } from './scan-model';

/** A printed test's OMR results: reading, saving sheets, matching and fixing them. */

const key = (schoolId: string, testId: string) => ['paper-results', schoolId, testId];

export function usePaperResults(schoolId: string, testId: string) {
  return useQuery({
    queryKey: key(schoolId, testId),
    queryFn: ({ signal }) => api(routes.paperResults, { params: { schoolId, testId }, signal }),
  });
}

function useRefresh(schoolId: string, testId: string) {
  const client = useQueryClient();
  return () => {
    void client.invalidateQueries({ queryKey: key(schoolId, testId) });
    // Reports show these results too.
    void client.invalidateQueries({ queryKey: ['class-report', schoolId] });
    void client.invalidateQueries({ queryKey: ['student-report', schoolId] });
  };
}

export function useResultSettings(schoolId: string, testId: string) {
  const client = useQueryClient();
  const refresh = useRefresh(schoolId, testId);
  return useMutation({
    mutationFn: (body: { classId: string | null; marking: Marking }) =>
      api(routes.setResultSettings, { params: { schoolId, testId }, body }),
    onSuccess: (data) => {
      client.setQueryData<PaperResultsResponse>(key(schoolId, testId), data);
      refresh();
    },
  });
}

/** Saves sheets in parts small enough for one request each, adding up the outcome. */
export function useSaveResults(schoolId: string, testId: string) {
  const refresh = useRefresh(schoolId, testId);
  return useMutation({
    mutationFn: async (body: { source: 'csv' | 'scan'; rows: ResultRow[] }) => {
      const total: SaveResultsResponse = { saved: 0, matched: 0, unmatched: 0, errors: [] };
      let offset = 0;
      for (const rows of inParts(body.rows)) {
        const part = await api(routes.saveResults, {
          params: { schoolId, testId },
          body: { source: body.source, rows },
        });
        total.saved += part.saved;
        total.matched += part.matched;
        total.unmatched += part.unmatched;
        total.errors.push(...part.errors.map((e) => ({ ...e, row: e.row + offset })));
        offset += rows.length;
      }
      return total;
    },
    onSettled: refresh,
  });
}

export function useEditResult(schoolId: string, testId: string) {
  const refresh = useRefresh(schoolId, testId);
  return useMutation({
    mutationFn: ({
      resultId,
      ...body
    }: {
      resultId: string;
      studentId?: string | null;
      setCode?: SetCode | null;
      answers?: string;
    }) => api(routes.editResult, { params: { schoolId, testId, resultId }, body }),
    onSuccess: refresh,
  });
}

export function useDeleteResult(schoolId: string, testId: string) {
  const refresh = useRefresh(schoolId, testId);
  return useMutation({
    mutationFn: (resultId: string) =>
      api(routes.deleteResult, { params: { schoolId, testId, resultId } }),
    onSuccess: refresh,
  });
}
