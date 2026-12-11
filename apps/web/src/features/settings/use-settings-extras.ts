import { ApiCallError, routes } from '@kiwiteach/shared';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';

/** Invitations, suspending, branding, the audit log and deleting a school. */

type InviteRole = 'admin' | 'teacher' | 'student';

function useChange<V, R>(call: (v: V) => Promise<R>, keys: unknown[][]) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: call,
    onSuccess: () => {
      for (const queryKey of keys) void client.invalidateQueries({ queryKey });
    },
  });
}

export function useMyInvites() {
  return useQuery({
    queryKey: ['my-invites'],
    queryFn: ({ signal }) => api(routes.myInvites, { signal }),
  });
}

export const useAcceptInvite = () =>
  useChange(
    (schoolId: string) => api(routes.acceptInvite, { params: { schoolId } }),
    [['my-invites'], ['me']],
  );

export const useDeclineInvite = () =>
  useChange(
    (schoolId: string) => api(routes.declineInvite, { params: { schoolId } }),
    [['my-invites']],
  );

export function useSchoolInvites(schoolId: string) {
  return useQuery({
    queryKey: ['school-invites', schoolId],
    queryFn: ({ signal }) => api(routes.schoolInvites, { params: { schoolId }, signal }),
  });
}

export const useInvite = (schoolId: string) =>
  useChange(
    (body: { email: string; role: InviteRole }) =>
      api(routes.invite, { params: { schoolId }, body }),
    [['school-invites', schoolId]],
  );

export const useCancelInvite = (schoolId: string) =>
  useChange(
    (email: string) => api(routes.cancelInvite, { params: { schoolId }, body: { email } }),
    [['school-invites', schoolId]],
  );

export const useSetMemberStatus = (schoolId: string) =>
  useChange(
    (v: { userId: string; status: 'active' | 'suspended' }) =>
      api(routes.setMemberStatus, {
        params: { schoolId, userId: v.userId },
        body: { status: v.status },
      }),
    [['members', schoolId]],
  );

export const useSetBranding = (schoolId: string) =>
  useChange(
    (brandColor: string | null) =>
      api(routes.setBranding, { params: { schoolId }, body: { brandColor } }),
    [['me']],
  );

export const useUploadLogo = (schoolId: string) =>
  useChange(
    async (file: File) => {
      const res = await fetch(`/api/schools/${schoolId}/logo`, {
        method: 'PUT',
        headers: { 'content-type': file.type },
        body: file,
        credentials: 'same-origin',
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          error?: { code: string; message: string };
        } | null;
        throw new ApiCallError(
          res.status,
          body?.error?.code ?? 'error',
          body?.error?.message ?? 'Upload failed',
        );
      }
    },
    [['me']],
  );

export const useRemoveLogo = (schoolId: string) =>
  useChange(() => api(routes.removeLogo, { params: { schoolId } }), [['me']]);

export const useDeleteSchool = (schoolId: string) =>
  useChange(
    (slug: string) => api(routes.deleteSchool, { params: { schoolId }, body: { slug } }),
    [['me']],
  );

export function useAuditLog(schoolId: string) {
  return useInfiniteQuery({
    queryKey: ['audit', schoolId],
    queryFn: ({ signal, pageParam }) =>
      api(routes.auditLog, { params: { schoolId }, query: { before: pageParam }, signal }),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (last) => last.next ?? undefined,
  });
}

export const logoUrl = (schoolId: string, version: string) =>
  `/api/schools/${schoolId}/logo?v=${encodeURIComponent(version)}`;
