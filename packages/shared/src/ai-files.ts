import * as z from 'zod';
import type { RouteSpec } from './contract';

/**
 * Files in the teacher AI chat: a PDF, a photo of a page or worksheet, or a
 * text or Word file attached to a question. The server keeps the file in R2
 * under the school, reads its text once (documents through Workers AI
 * conversion, photos through a vision model) and sends that text with the
 * question, marked as material from the file, not instructions.
 */

export const AI_ATTACHMENT_MAX_BYTES = 15 * 1024 * 1024;
export const DOCX_TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
/** Old binary Word files (.doc). */
export const DOC_TYPE = 'application/msword';
export const CSV_TYPE = 'text/csv';
export const AI_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
export const AI_ATTACHMENT_TYPES = [
  'application/pdf',
  'text/plain',
  'text/markdown',
  CSV_TYPE,
  DOCX_TYPE,
  DOC_TYPE,
  ...AI_IMAGE_TYPES,
] as const;
export type AiAttachmentType = (typeof AI_ATTACHMENT_TYPES)[number];
/** Characters of a file's text kept and sent to the model. */
export const AI_ATTACHMENT_TEXT_MAX = 60_000;
/** Files one question may carry. */
export const MAX_QUESTION_FILES = 3;

export const AI_ATTACHMENT_UPLOAD_PATH = '/api/schools/:schoolId/ai/attachments';

export const AiAttachment = z.object({
  id: z.string(),
  fileName: z.string(),
  contentType: z.string(),
  sizeBytes: z.number(),
  /** failed: the file is kept but no text could be read from it. */
  status: z.enum(['ready', 'failed']),
  textChars: z.number(),
  error: z.string().nullable(),
  createdAt: z.number(),
});
export type AiAttachment = z.infer<typeof AiAttachment>;

export const AiAttachmentUploadQuery = z.object({
  fileName: z.string().trim().min(1).max(200),
});
export const AiAttachmentParams = z.object({ schoolId: z.uuid(), attachmentId: z.uuid() });
export const AiAttachmentResponse = z.object({ attachment: AiAttachment });

/** A file named on a question, as the chat shows it. */
export const MessageFile = z.object({ id: z.string(), name: z.string().max(200) });

/** A question the assistant drafted from a file, shown in the Paper panel before it is saved. */
export const DraftedQuestion = z.object({
  text: z.string().max(20_000),
  options: z.array(z.string().max(5_000)).max(6),
  correctIndex: z.number().int().nullable(),
  difficulty: z.string().max(10).nullable(),
  explanation: z.string().max(20_000).nullable().default(null),
  /** Chapter drafts (ai-forge.ts): a bank question mixed into the draft, saved by reference. */
  bankQuestionId: z.string().max(64).nullish(),
  /** Chapter drafts: the chapter it was written from, its topic and the passage it rests on. */
  chapterId: z.string().max(64).nullish(),
  topic: z.string().max(200).nullish(),
  passage: z.string().max(400).nullish(),
});
export type DraftedQuestion = z.infer<typeof DraftedQuestion>;

export const QuestionDraftParams = z.object({ schoolId: z.uuid(), draftId: z.uuid() });
export const QuestionDraftResponse = z.object({
  draft: z.object({
    id: z.string(),
    title: z.string(),
    fileName: z.string().nullable(),
    questions: z.array(DraftedQuestion),
    createdAt: z.number(),
    /** Chapter drafts (ai-forge.ts) are written in chunks: status and how many were asked for. */
    kind: z.enum(['file', 'chapters']).default('file'),
    status: z.enum(['generating', 'ready', 'failed']).default('ready'),
    target: z.number().int().nullable().default(null),
    error: z.string().nullable().default(null),
  }),
});

export const aiFileRoutes = {
  aiQuestionDraft: {
    method: 'GET',
    path: '/api/schools/:schoolId/ai/drafts/:draftId',
    response: QuestionDraftResponse,
  },
  aiAttachmentUpload: {
    method: 'POST',
    path: AI_ATTACHMENT_UPLOAD_PATH,
    response: AiAttachmentResponse,
  },
  aiAttachment: {
    method: 'GET',
    path: '/api/schools/:schoolId/ai/attachments/:attachmentId',
    response: AiAttachmentResponse,
  },
  aiAttachmentDelete: {
    method: 'DELETE',
    path: '/api/schools/:schoolId/ai/attachments/:attachmentId',
    response: z.object({ ok: z.literal(true) }),
  },
} as const satisfies Record<string, RouteSpec>;
