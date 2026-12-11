import { APP_PATH, routes } from '@kiwiteach/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';

export const MOCK_PATH = `${APP_PATH}/mock-tests`;

/** /app/mock-tests[/<testId>/take | /results/<attemptId> | /practice/…]. */
export function mockTarget(
  path: string,
):
  | { view: 'list' }
  | { view: 'practice' }
  | { view: 'take'; testId: string }
  | { view: 'result'; attemptId: string } {
  const [first, second] = path.slice(MOCK_PATH.length).split('/').filter(Boolean);
  if (first === 'practice') return { view: 'practice' };
  if (first === 'results' && second) return { view: 'result', attemptId: second };
  if (first && second === 'take') return { view: 'take', testId: first };
  return { view: 'list' };
}

export function useMockCatalog() {
  return useQuery({
    queryKey: ['mock-catalog'],
    queryFn: ({ signal }) => api(routes.mockCatalog, { signal }),
  });
}

export function useMockHistory() {
  return useQuery({
    queryKey: ['mock-history'],
    queryFn: ({ signal }) => api(routes.mockHistory, { signal }),
  });
}

export function useMockPaper(testId: string) {
  return useQuery({
    queryKey: ['mock-paper', testId],
    queryFn: ({ signal }) => api(routes.mockPaper, { params: { testId }, signal }),
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
  });
}

export function useMockResult(attemptId: string) {
  return useQuery({
    queryKey: ['mock-result', attemptId],
    queryFn: ({ signal }) => api(routes.mockResult, { params: { attemptId }, signal }),
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
  });
}

export function useMockSubmit(testId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: { answers: Record<string, number>; durationSeconds: number }) =>
      api(routes.mockSubmit, { params: { testId }, body }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['mock-catalog'] });
      void client.invalidateQueries({ queryKey: ['mock-history'] });
    },
  });
}

/** Answers in progress, kept in this browser so a reload does not lose them. */
export interface Draft {
  startedAt: number;
  answers: Record<string, number>;
  marked: string[];
}

const draftKey = (testId: string) => `kiwi_mock_${testId}`;

export function readDraft(testId: string): Draft | null {
  try {
    const raw = localStorage.getItem(draftKey(testId));
    return raw ? (JSON.parse(raw) as Draft) : null;
  } catch {
    return null;
  }
}

export function writeDraft(testId: string, draft: Draft | null) {
  try {
    if (draft) localStorage.setItem(draftKey(testId), JSON.stringify(draft));
    else localStorage.removeItem(draftKey(testId));
  } catch {
    // Not kept; the test still works.
  }
}
