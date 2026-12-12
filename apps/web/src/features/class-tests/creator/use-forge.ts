import {
  type ForgeAttachBody,
  type ForgeDifficulty,
  type ForgeKind,
  routes,
} from '@kiwiteach/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import type * as z from 'zod';
import { api } from '../../../lib/api';

/**
 * "Generate with AI" in the class test creator: estimate the cost, start a
 * chapter draft, poll it while the server writes it, and add it to the test
 * once the test is made.
 */

export interface ForgeAsk {
  chapterIds: string[];
  count: number;
  difficulty: ForgeDifficulty;
  kinds: ForgeKind[];
  focus?: string;
}

export function useForgeEstimate(schoolId: string) {
  return useMutation({
    mutationFn: (body: ForgeAsk) => api(routes.aiForgeEstimate, { params: { schoolId }, body }),
  });
}

export function useForgeStart(schoolId: string) {
  return useMutation({
    mutationFn: (body: ForgeAsk) => api(routes.aiForgeStart, { params: { schoolId }, body }),
  });
}

/** The draft being written; polled until it is ready or failed. */
export function useForgeDraft(schoolId: string, draftId: string | null) {
  return useQuery({
    queryKey: ['ai-draft', schoolId, draftId],
    enabled: draftId !== null,
    queryFn: ({ signal }) =>
      api(routes.aiQuestionDraft, { params: { schoolId, draftId: draftId ?? '' }, signal }),
    refetchInterval: (q) => (q.state.data?.draft.status === 'generating' ? 2500 : false),
  });
}

/** Adds a finished draft to a test, or makes a test of it alone (the draft is used up). */
export function attachForge(
  schoolId: string,
  draftId: string,
  body: z.input<typeof ForgeAttachBody>,
) {
  return api(routes.aiForgeAttach, { params: { schoolId, draftId }, body });
}
