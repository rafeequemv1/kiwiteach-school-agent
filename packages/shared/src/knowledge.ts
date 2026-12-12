import * as z from 'zod';
import type { RouteSpec } from './contract';

/**
 * Knowledge bases (decision 0024): the operators' collections (exam,
 * classes, subjects, chapters) and the PDF, Word or text context files uploaded
 * per chapter, whose text the AI reads when it writes questions and notes.
 */

const Ok = z.object({ ok: z.literal(true) });
const Id = z.string().min(1).max(64);
const Name = z.string().trim().min(1).max(120);

/** PDFs, Word files (.docx, old .doc) and plain or Markdown text, up to 25 MB. */
export const KB_FILE_MAX_BYTES = 25 * 1024 * 1024;
export const KB_FILE_TYPES = [
  'application/pdf',
  'text/plain',
  'text/markdown',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
] as const;
export type KbFileType = (typeof KB_FILE_TYPES)[number];
/** Extracted text kept per file (characters); longer text is cut. */
export const KB_TEXT_MAX_CHARS = 400_000;

export const KnowledgeBase = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  exam: z.string().nullable(),
  isCatalog: z.boolean(),
  chapterCount: z.number(),
  fileCount: z.number(),
  questionCount: z.number(),
});
export type KnowledgeBase = z.infer<typeof KnowledgeBase>;
export const KnowledgeBasesResponse = z.object({ bases: z.array(KnowledgeBase) });
export const KnowledgeBaseResponse = z.object({ base: KnowledgeBase });

export const NewKnowledgeBaseBody = z.strictObject({
  name: Name,
  description: z.string().trim().max(1000).default(''),
  exam: z.string().trim().max(80).default(''),
});
export const EditKnowledgeBaseBody = z.strictObject({
  name: Name.optional(),
  description: z.string().trim().max(1000).optional(),
  exam: z.string().trim().max(80).optional(),
});
export const KbParams = z.object({ kbId: Id });

export const KbFile = z.object({
  id: z.string(),
  kbId: z.string(),
  chapterId: z.string(),
  fileName: z.string(),
  contentType: z.string(),
  sizeBytes: z.number(),
  status: z.enum(['pending', 'ready', 'failed']),
  textChars: z.number(),
  error: z.string().nullable(),
  createdAt: z.number(),
});
export type KbFile = z.infer<typeof KbFile>;
export const KbFilesQuery = z.object({ chapterId: Id.optional() });
export const KbFilesResponse = z.object({ files: z.array(KbFile) });
export const KbFileResponse = z.object({ file: KbFile });
export const KbFileParams = z.object({ fileId: Id });
export const KbFileUploadQuery = z.object({
  kbId: Id,
  chapterId: Id,
  fileName: z.string().trim().min(1).max(200),
});
export const KbFileTextResponse = z.object({
  text: z.string(),
  chars: z.number(),
  truncated: z.boolean(),
});

/** A file download streams the file, so it is a path rather than a JSON route. */
export const KB_FILE_DOWNLOAD_PATH = '/api/admin/knowledge/files/:fileId/download';
export const KB_FILE_UPLOAD_PATH = '/api/admin/knowledge/files/upload';

const BASE = '/api/admin/knowledge';

export const knowledgeRoutes = {
  kbList: { method: 'GET', path: `${BASE}/bases`, response: KnowledgeBasesResponse },
  kbCreate: {
    method: 'POST',
    path: `${BASE}/bases`,
    body: NewKnowledgeBaseBody,
    response: KnowledgeBaseResponse,
  },
  kbEdit: {
    method: 'PATCH',
    path: `${BASE}/bases/:kbId`,
    body: EditKnowledgeBaseBody,
    response: KnowledgeBaseResponse,
  },
  kbDelete: { method: 'DELETE', path: `${BASE}/bases/:kbId`, response: Ok },
  kbFiles: {
    method: 'GET',
    path: `${BASE}/bases/:kbId/files`,
    query: KbFilesQuery,
    response: KbFilesResponse,
  },
  kbFileUpload: {
    method: 'POST',
    path: KB_FILE_UPLOAD_PATH,
    query: KbFileUploadQuery,
    response: KbFileResponse,
  },
  kbFileExtract: {
    method: 'POST',
    path: `${BASE}/files/:fileId/extract`,
    response: KbFileResponse,
  },
  kbFileText: { method: 'GET', path: `${BASE}/files/:fileId/text`, response: KbFileTextResponse },
  kbFileDelete: { method: 'DELETE', path: `${BASE}/files/:fileId`, response: Ok },
} as const satisfies Record<string, RouteSpec>;
