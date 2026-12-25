import { type ChosenOptions, routes } from '@kiwiteach/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { MOCK_PATH } from '../mock-tests/use-mock-tests';

/** Self-practice from the school's question banks: /app/mock-tests/practice[/<school>/<set>]. */

export const PRACTICE_PATH = `${MOCK_PATH}/practice`;
export const practicePath = (schoolId: string, practiceId: string) =>
  `${PRACTICE_PATH}/${schoolId}/${practiceId}`;

export function usePracticeChapters(schoolId: string) {
  return useQuery({
    queryKey: ['practice-chapters', schoolId],
    queryFn: ({ signal }) => api(routes.practiceChapters, { params: { schoolId }, signal }),
    staleTime: 5 * 60_000,
  });
}

export function usePracticeHistory(schoolId: string) {
  return useQuery({
    queryKey: ['practice-history', schoolId],
    queryFn: ({ signal }) => api(routes.practiceHistory, { params: { schoolId }, signal }),
  });
}

export function usePracticeSet(schoolId: string, practiceId: string) {
  return useQuery({
    queryKey: ['practice-set', practiceId],
    queryFn: ({ signal }) => api(routes.practiceSet, { params: { schoolId, practiceId }, signal }),
    staleTime: Number.POSITIVE_INFINITY,
    refetchOnWindowFocus: false,
    retry: false,
  });
}

export function useStartPractice(schoolId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: {
      chapterIds: string[];
      difficulty?: 'Easy' | 'Medium' | 'Hard';
      count: number;
      feedback: 'instant' | 'end';
    }) => api(routes.startPractice, { params: { schoolId }, body }),
    onSuccess: (data) => {
      client.setQueryData(['practice-set', data.practice.id], data);
      void client.invalidateQueries({ queryKey: ['practice-history', schoolId] });
    },
  });
}

export function useSubmitPractice(schoolId: string, practiceId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (answers: ChosenOptions) =>
      api(routes.submitPractice, { params: { schoolId, practiceId }, body: { answers } }),
    onSuccess: (data) => {
      client.setQueryData(['practice-set', practiceId], data);
      clearDraft(practiceId);
      void client.invalidateQueries({ queryKey: ['practice-history', schoolId] });
    },
  });
}

/** Answers in progress stay on this device until submitted. */
const draftKey = (id: string) => `kiwi_practice_${id}`;

export function readDraft(id: string): ChosenOptions {
  try {
    const raw = localStorage.getItem(draftKey(id));
    return raw ? (JSON.parse(raw) as ChosenOptions) : {};
  } catch {
    return {};
  }
}

export function writeDraft(id: string, answers: ChosenOptions) {
  try {
    localStorage.setItem(draftKey(id), JSON.stringify(answers));
  } catch {
    // Not kept; the set still works.
  }
}

function clearDraft(id: string) {
  try {
    localStorage.removeItem(draftKey(id));
  } catch {
    // Nothing kept.
  }
}
