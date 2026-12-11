import { type AssignableRole, routes } from '@kiwiteach/shared';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type * as z from 'zod';
import { api } from '../../lib/api';

/** Settings: the profile, a school's members, staff code and AI use. */

type Role = z.infer<typeof AssignableRole>;

function useChange<V, R>(call: (v: V) => Promise<R>, keys: unknown[][]) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: call,
    onSuccess: () => {
      for (const queryKey of keys) void client.invalidateQueries({ queryKey });
    },
  });
}

export const useUpdateProfile = () =>
  useChange(
    (displayName: string) => api(routes.updateProfile, { body: { displayName } }),
    [['me']],
  );

export const useSignOutOthers = () => useMutation({ mutationFn: () => api(routes.signOutOthers) });

export const useRenameSchool = (schoolId: string) =>
  useChange(
    (name: string) => api(routes.renameSchool, { params: { schoolId }, body: { name } }),
    [['me']],
  );

export const useLeaveSchool = () =>
  useChange((schoolId: string) => api(routes.leaveSchool, { params: { schoolId } }), [['me']]);

export function useMembers(schoolId: string) {
  return useInfiniteQuery({
    queryKey: ['members', schoolId],
    queryFn: ({ signal, pageParam }) =>
      api(routes.listMembers, {
        params: { schoolId },
        query: { limit: 100, cursor: pageParam },
        signal,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

export const useSetMemberRole = (schoolId: string) =>
  useChange(
    (v: { userId: string; role: Role }) =>
      api(routes.updateMember, { params: { schoolId, userId: v.userId }, body: { role: v.role } }),
    [['members', schoolId]],
  );

export const useRemoveMember = (schoolId: string) =>
  useChange(
    (userId: string) => api(routes.removeMember, { params: { schoolId, userId } }),
    [['members', schoolId]],
  );

export function useStaffCode(schoolId: string) {
  return useQuery({
    queryKey: ['staff-code', schoolId],
    queryFn: ({ signal }) => api(routes.staffCode, { params: { schoolId }, signal }),
  });
}

export const useNewStaffCode = (schoolId: string) =>
  useChange(() => api(routes.newStaffCode, { params: { schoolId } }), [['staff-code', schoolId]]);

export const useClearStaffCode = (schoolId: string) =>
  useChange(() => api(routes.clearStaffCode, { params: { schoolId } }), [['staff-code', schoolId]]);

export function useAiUsage(schoolId: string) {
  return useQuery({
    queryKey: ['ai-usage', schoolId],
    queryFn: ({ signal }) => api(routes.aiUsage, { params: { schoolId }, signal }),
  });
}

/** US dollars from micro-dollars: $4.27. */
export const dollars = (micros: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(micros / 1_000_000);
