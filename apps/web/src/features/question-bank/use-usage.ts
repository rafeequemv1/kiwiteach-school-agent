import { routes } from '@kiwiteach/shared';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';

/** How much of the bank was used, and where; read afresh each time it is opened. */
export function useBankUsage(schoolId: string) {
  return useQuery({
    queryKey: ['bank-usage', schoolId],
    queryFn: ({ signal }) => api(routes.bankUse, { params: { schoolId }, signal }),
  });
}

/** Every test, exam and paper that used one question. */
export function useQuestionUses(schoolId: string, questionId: string, open: boolean) {
  return useQuery({
    queryKey: ['question-uses', schoolId, questionId],
    enabled: open,
    queryFn: ({ signal }) => api(routes.questionUses, { params: { schoolId, questionId }, signal }),
  });
}
