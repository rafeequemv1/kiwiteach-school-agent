import { routes } from '@kiwiteach/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';

/** Where the map comes from: a school's banks (teachers) or every collection (operators). */
export type BankMapScope = { schoolId: string } | { admin: true };

export function useBankMap(scope: BankMapScope, collectionId: string | null) {
  const query = collectionId ? { collectionId } : {};
  return useQuery({
    queryKey: ['bank-map', 'schoolId' in scope ? scope.schoolId : 'admin', collectionId],
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    queryFn: ({ signal }) =>
      'schoolId' in scope
        ? api(routes.bankMap, { params: { schoolId: scope.schoolId }, query, signal })
        : api(routes.adminBankMap, { query, signal }),
  });
}
