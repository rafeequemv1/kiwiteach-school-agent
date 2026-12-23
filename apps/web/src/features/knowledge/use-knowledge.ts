import {
  ApiCallError,
  type EditKnowledgeBaseBody,
  KB_FILE_UPLOAD_PATH,
  KbFileResponse,
  type NewKnowledgeBaseBody,
  routes,
} from '@kiwiteach/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type * as z from 'zod';
import { api } from '../../lib/api';

/** Knowledge bases, their files, prompt sets and AI generation (decision 0024). */

function useInvalidate() {
  const client = useQueryClient();
  return (...keys: string[]) => {
    for (const key of keys) void client.invalidateQueries({ queryKey: [key] });
  };
}

export function useBases() {
  return useQuery({
    queryKey: ['kb-bases'],
    queryFn: ({ signal }) => api(routes.kbList, { signal }),
  });
}

export function useCreateBase() {
  const refresh = useInvalidate();
  return useMutation({
    mutationFn: (body: z.input<typeof NewKnowledgeBaseBody>) => api(routes.kbCreate, { body }),
    onSuccess: () => refresh('kb-bases', 'content-collections'),
  });
}

export function useEditBase() {
  const refresh = useInvalidate();
  return useMutation({
    mutationFn: ({ kbId, body }: { kbId: string; body: z.input<typeof EditKnowledgeBaseBody> }) =>
      api(routes.kbEdit, { params: { kbId }, body }),
    onSuccess: () => refresh('kb-bases', 'content-collections'),
  });
}

export function useDeleteBase() {
  const refresh = useInvalidate();
  return useMutation({
    mutationFn: (kbId: string) => api(routes.kbDelete, { params: { kbId } }),
    onSuccess: () => refresh('kb-bases', 'content-collections'),
  });
}

export function useAddChapter(kbId: string) {
  const refresh = useInvalidate();
  return useMutation({
    mutationFn: (body: { className: string; subjectName: string; name: string }) =>
      api(routes.createChapter, { body: { kbId, ...body } }),
    onSuccess: () => refresh('content-syllabus', 'kb-bases'),
  });
}

export function useKbFiles(kbId: string, chapterId: string) {
  return useQuery({
    queryKey: ['kb-files', kbId, chapterId],
    queryFn: ({ signal }) =>
      api(routes.kbFiles, { params: { kbId }, query: { chapterId }, signal }),
  });
}

/** Every file of a collection, for the explorer's per-chapter counts. */
export function useAllKbFiles(kbId: string) {
  return useQuery({
    queryKey: ['kb-files', kbId, 'all'],
    queryFn: ({ signal }) => api(routes.kbFiles, { params: { kbId }, query: {}, signal }),
  });
}

export function useRenameChapter() {
  const refresh = useInvalidate();
  return useMutation({
    mutationFn: ({ chapterId, name }: { chapterId: string; name: string }) =>
      api(routes.renameChapter, { params: { chapterId }, body: { name } }),
    onSuccess: () => refresh('content-syllabus'),
  });
}

const BY_EXTENSION: Record<string, string> = {
  md: 'text/markdown',
  txt: 'text/plain',
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  doc: 'application/msword',
};

/** The type of a file the browser did not label (often .md, sometimes Word). */
export function typeFromName(name: string): string {
  return BY_EXTENSION[name.split('.').pop() ?? ''] ?? '';
}

/** Sends the file as the request body; its details go in the query string. */
async function uploadFile(input: { kbId: string; chapterId: string; file: File }) {
  const query = new URLSearchParams({
    kbId: input.kbId,
    chapterId: input.chapterId,
    fileName: input.file.name,
  });
  const name = input.file.name.toLowerCase();
  const type = input.file.type || typeFromName(name);
  const res = await fetch(`${KB_FILE_UPLOAD_PATH}?${query}`, {
    method: 'POST',
    headers: { 'content-type': type || 'application/octet-stream' },
    body: input.file,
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
  return KbFileResponse.parse(body);
}

export function useUploadKbFile() {
  const refresh = useInvalidate();
  return useMutation({
    mutationFn: uploadFile,
    onSuccess: () => refresh('kb-files', 'kb-bases'),
  });
}

export function useExtractKbFile() {
  const refresh = useInvalidate();
  return useMutation({
    mutationFn: (fileId: string) => api(routes.kbFileExtract, { params: { fileId } }),
    onSuccess: () => refresh('kb-files', 'kb-file-text'),
  });
}

export function useDeleteKbFile() {
  const refresh = useInvalidate();
  return useMutation({
    mutationFn: (fileId: string) => api(routes.kbFileDelete, { params: { fileId } }),
    onSuccess: () => refresh('kb-files', 'kb-bases'),
  });
}

export function useKbFileText(fileId: string | null) {
  return useQuery({
    queryKey: ['kb-file-text', fileId],
    enabled: fileId !== null,
    queryFn: ({ signal }) => api(routes.kbFileText, { params: { fileId: fileId ?? '' }, signal }),
  });
}

export const kbFileDownloadUrl = (fileId: string) =>
  `/api/admin/knowledge/files/${encodeURIComponent(fileId)}/download`;

export function usePromptSets(kbId: string | null) {
  return useQuery({
    queryKey: ['kb-prompt-sets', kbId],
    queryFn: ({ signal }) => api(routes.kbPromptSets, { query: kbId ? { kbId } : {}, signal }),
  });
}

export function useGenerateNotes() {
  const refresh = useInvalidate();
  return useMutation({
    mutationFn: ({ chapterId, promptSetId }: { chapterId: string; promptSetId: string | null }) =>
      api(routes.genChapterNotes, { params: { chapterId }, body: { promptSetId } }),
    onSuccess: () => refresh('admin-materials', 'school-materials'),
  });
}
