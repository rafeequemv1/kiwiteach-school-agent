import { type AdminEditQuestionBody, routes } from '@kiwiteach/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type * as z from 'zod';
import { api } from '../../lib/api';

/** An operator correcting any bank question. */
export function useAdminEditQuestion() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      questionId,
      body,
    }: {
      questionId: string;
      body: z.input<typeof AdminEditQuestionBody>;
    }) => api(routes.adminEditQuestion, { params: { questionId }, body }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['admin-flags'] }),
  });
}
