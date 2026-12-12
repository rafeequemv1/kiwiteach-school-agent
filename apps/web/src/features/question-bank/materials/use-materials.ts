import {
  ApiCallError,
  type EditMaterialBody,
  MaterialResponse,
  type NewMaterialBody,
  routes,
} from '@kiwiteach/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type * as z from 'zod';
import { api } from '../../../lib/api';

/** Study materials (decision 0023): the operators' tool and the teachers' list. */

export function useSchoolMaterials(schoolId: string, kbId: string, chapterId: string) {
  return useQuery({
    queryKey: ['school-materials', schoolId, kbId, chapterId],
    queryFn: ({ signal }) =>
      api(routes.schoolMaterials, { params: { schoolId }, query: { kbId, chapterId }, signal }),
  });
}

export function useAdminMaterials(kbId: string) {
  return useQuery({
    queryKey: ['admin-materials', kbId],
    queryFn: ({ signal }) => api(routes.adminMaterials, { query: { kbId }, signal }),
  });
}

/** Where a file downloads from: the Worker checks the school's access on every request. */
export const schoolFileUrl = (schoolId: string, materialId: string) =>
  `/api/schools/${encodeURIComponent(schoolId)}/materials/${encodeURIComponent(materialId)}/file`;
export const adminFileUrl = (materialId: string) =>
  `/api/admin/materials/${encodeURIComponent(materialId)}/file`;

function useRefresh(kbId: string) {
  const client = useQueryClient();
  return () => {
    void client.invalidateQueries({ queryKey: ['admin-materials', kbId] });
    void client.invalidateQueries({ queryKey: ['school-materials'] });
  };
}

export interface UploadInput {
  kbId: string;
  chapterId: string | null;
  title: string;
  description: string;
  file: File;
}

/** Sends the file as the request body; its details go in the query string. */
async function uploadFile({ kbId, chapterId, title, description, file }: UploadInput) {
  const query = new URLSearchParams({ kbId, title, description, fileName: file.name });
  if (chapterId) query.set('chapterId', chapterId);
  const res = await fetch(`${routes.uploadMaterial.path}?${query}`, {
    method: 'POST',
    headers: { 'content-type': file.type || 'application/octet-stream' },
    body: file,
    credentials: 'same-origin',
  });
  const body = (await res.json().catch(() => null)) as {
    error?: { code: string; message: string };
  } | null;
  if (!res.ok) {
    throw new ApiCallError(
      res.status,
      body?.error?.code ?? 'error',
      body?.error?.message ?? 'Upload failed',
    );
  }
  return MaterialResponse.parse(body);
}

export function useAddMaterial(kbId: string) {
  const refresh = useRefresh(kbId);
  return useMutation({
    mutationFn: (input: { file: UploadInput } | { body: z.input<typeof NewMaterialBody> }) =>
      'file' in input ? uploadFile(input.file) : api(routes.createMaterial, { body: input.body }),
    onSuccess: refresh,
  });
}

export function useEditMaterial(kbId: string) {
  const refresh = useRefresh(kbId);
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: z.input<typeof EditMaterialBody> }) =>
      api(routes.editMaterial, { params: { materialId: id }, body }),
    onSuccess: refresh,
  });
}

export function useDeleteMaterial(kbId: string) {
  const refresh = useRefresh(kbId);
  return useMutation({
    mutationFn: (id: string) => api(routes.deleteMaterial, { params: { materialId: id } }),
    onSuccess: refresh,
  });
}

/** "2.4 MB" */
export function fileSize(bytes: number | null): string {
  if (bytes === null) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
