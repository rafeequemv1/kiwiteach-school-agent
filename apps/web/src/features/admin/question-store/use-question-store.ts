import { type QuestionImportBody, type ResponseOf, routes } from '@kiwiteach/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type * as z from 'zod';
import { api } from '../../../lib/api';

/** Admin > Question store: the exams with their counts, and importing a JSON file. */

export type ImportResult = ResponseOf<typeof routes.questionStoreImport>;
type ImportInput = z.input<typeof QuestionImportBody>;

/** Most questions one import call takes (the API's limit). */
export const IMPORT_CHUNK = 250;

export function useStoreExams() {
  return useQuery({
    queryKey: ['question-store-exams'],
    queryFn: ({ signal }) => api(routes.questionStoreExams, { signal }),
  });
}

/** The file's questions in calls of at most IMPORT_CHUNK, results added together. */
export async function importInChunks(
  body: ImportInput,
  onProgress?: (done: number, total: number) => void,
): Promise<ImportResult> {
  const all = body.questions ?? [];
  const total: ImportResult = {
    paperId: null,
    counts: { created: 0, updated: 0, unchanged: 0, reused: 0, drafts: 0 },
    questions: [],
  };
  for (let i = 0; i < Math.max(all.length, 1); i += IMPORT_CHUNK) {
    const part = await api(routes.questionStoreImport, {
      body: { ...body, questions: all.slice(i, i + IMPORT_CHUNK) },
    });
    total.paperId = part.paperId ?? total.paperId;
    for (const k of Object.keys(total.counts) as (keyof ImportResult['counts'])[]) {
      total.counts[k] += part.counts[k];
    }
    total.questions.push(...part.questions);
    onProgress?.(Math.min(i + IMPORT_CHUNK, all.length), all.length);
  }
  return total;
}

export function useStoreImport(onProgress?: (done: number, total: number) => void) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: ImportInput) => importInChunks(body, onProgress),
    onSuccess: () => void client.invalidateQueries({ queryKey: ['question-store-exams'] }),
  });
}
