import { routes } from '@kiwiteach/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';

/** The teacher's MCP servers in a school (Settings, MCP connect). */
export function useMcpServers(schoolId: string) {
  return useQuery({
    queryKey: ['mcp-servers', schoolId],
    queryFn: ({ signal }) => api(routes.mcpServers, { params: { schoolId }, signal }),
  });
}

function useMcpChange<V, R>(schoolId: string, call: (v: V) => Promise<R>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: call,
    onSettled: () => void client.invalidateQueries({ queryKey: ['mcp-servers', schoolId] }),
  });
}

export const useAddMcpServer = (schoolId: string) =>
  useMcpChange(schoolId, (body: { name: string; url: string; token?: string }) =>
    api(routes.addMcpServer, { params: { schoolId }, body }),
  );

export const useUpdateMcpServer = (schoolId: string) =>
  useMcpChange(
    schoolId,
    (v: {
      serverId: string;
      body: { enabled?: boolean; tools?: Record<string, boolean>; token?: string | null };
    }) => api(routes.updateMcpServer, { params: { schoolId, serverId: v.serverId }, body: v.body }),
  );

export const useRefreshMcpServer = (schoolId: string) =>
  useMcpChange(schoolId, (serverId: string) =>
    api(routes.refreshMcpServer, { params: { schoolId, serverId } }),
  );

export const useDeleteMcpServer = (schoolId: string) =>
  useMcpChange(schoolId, (serverId: string) =>
    api(routes.deleteMcpServer, { params: { schoolId, serverId } }),
  );
