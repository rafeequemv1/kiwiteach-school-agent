import { routes } from '@kiwiteach/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';

/** The teacher's access tokens for KiwiTeach's MCP server in a school. */
export function useAccessTokens(schoolId: string) {
  return useQuery({
    queryKey: ['access-tokens', schoolId],
    queryFn: ({ signal }) => api(routes.accessTokens, { params: { schoolId }, signal }),
  });
}

function useTokenChange<V, R>(schoolId: string, call: (v: V) => Promise<R>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: call,
    onSettled: () => void client.invalidateQueries({ queryKey: ['access-tokens', schoolId] }),
  });
}

export const useCreateAccessToken = (schoolId: string) =>
  useTokenChange(schoolId, (body: { name: string; days: 30 | 90 | 365 | null }) =>
    api(routes.createAccessToken, { params: { schoolId }, body }),
  );

export const useRevokeAccessToken = (schoolId: string) =>
  useTokenChange(schoolId, (tokenId: string) =>
    api(routes.revokeAccessToken, { params: { schoolId, tokenId } }),
  );
