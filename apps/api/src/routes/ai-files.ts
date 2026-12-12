import {
  AI_ATTACHMENT_MAX_BYTES,
  AI_ATTACHMENT_TYPES,
  AiAttachmentParams,
  type AiAttachmentType,
  AiAttachmentUploadQuery,
  DraftedQuestion,
  QuestionDraftParams,
  routes,
  SchoolParams,
  safeFileName,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import * as z from 'zod';
import {
  ATTACHMENT_COLUMNS,
  extractAttachment,
  isImage,
  sniffAttachment,
  toAttachment,
  VISION_MODEL,
} from '../ai/attachments';
import { reserveSpend, settleSpend } from '../ai/budget';
import { costMicros } from '../ai/model';
import type { AppEnv } from '../env';
import { ApiError, errorResponse } from '../errors';
import { inSchool } from '../lib/tenant';
import { validate } from '../lib/validate';
import { errorFields, log } from '../log';

/**
 * Files in the teacher AI chat (ai-files.ts in @kiwiteach/shared): upload one
 * (the text is read straight away), look at it, delete it, and read a draft
 * of questions the chat wrote from one. Files are private to the teacher;
 * the bytes stay in R2 under the school.
 */

/** Uploads one teacher may make in an hour, and a whole school in a day. */
export const USER_UPLOADS_PER_HOUR = 20;
export const SCHOOL_UPLOADS_PER_DAY = 300;
/** What reading a photo is assumed to cost before it runs (reserved, then settled). */
const VISION_ESTIMATE = { inputTokens: 3000, outputTokens: 2500 };

const tooLarge = () =>
  new ApiError(413, 'file_too_large', 'Files can be at most 15 MB. Try a smaller copy.');
const wrongType = () =>
  new ApiError(
    415,
    'file_type',
    'Attach a PDF, a photo (PNG, JPEG or WebP), a Word file (.docx or .doc), a CSV or a text file.',
  );
const notFound = () => new ApiError(404, 'file_not_found', 'That file no longer exists.');
const fileKey = (schoolId: string, id: string) => `ai-files/${schoolId}/${id}`;

export const aiFileRoutes = new Hono<AppEnv>()
  .post(
    routes.aiAttachmentUpload.path,
    // Exempt from the app-wide body limit (app.ts); this is the upload's own.
    bodyLimit({
      maxSize: AI_ATTACHMENT_MAX_BYTES,
      onError: (c) => errorResponse(c, tooLarge()),
    }),
    validate('param', SchoolParams),
    validate('query', AiAttachmentUploadQuery),
    async (c) => {
      const { schoolId } = c.req.valid('param');
      const { fileName } = c.req.valid('query');
      const userId = c.var.user.id;
      // Demo accounts get canned answers and spend nothing; reading files would.
      if (c.var.user.demoExpiresAt !== null) {
        throw new ApiError(403, 'demo_no_files', 'Attaching files is not part of the demo.');
      }
      const type = c.req.header('content-type')?.split(';')[0]?.trim().toLowerCase() ?? '';
      if (!(AI_ATTACHMENT_TYPES as readonly string[]).includes(type)) throw wrongType();
      if (Number(c.req.header('content-length') ?? 0) > AI_ATTACHMENT_MAX_BYTES) throw tooLarge();
      const contentType = type as AiAttachmentType;
      const row = await inSchool(c, schoolId, 'ai.use', async (db) => {
        const now = Math.floor(Date.now() / 1000);
        const [mine, school] = await Promise.all([
          db.query
            .selectFrom('ai_attachments')
            .select((eb) => eb.fn.countAll<number>().as('n'))
            .where('user_id', '=', userId)
            .where('created_at', '>=', now - 3600)
            .executeTakeFirstOrThrow(),
          db.query
            .selectFrom('ai_attachments')
            .select((eb) => eb.fn.countAll<number>().as('n'))
            .where('school_id', '=', schoolId)
            .where('created_at', '>=', now - 86_400)
            .executeTakeFirstOrThrow(),
        ]);
        if (mine.n >= USER_UPLOADS_PER_HOUR || school.n >= SCHOOL_UPLOADS_PER_DAY) {
          c.header('Retry-After', '3600');
          throw new ApiError(
            429,
            'file_upload_limit',
            'You have attached many files recently. Please try again later.',
          );
        }
        const bytes = await c.req.arrayBuffer();
        if (bytes.byteLength === 0) throw new ApiError(400, 'file_empty', 'The file is empty.');
        if (bytes.byteLength > AI_ATTACHMENT_MAX_BYTES) throw tooLarge();
        if (!sniffAttachment(contentType, new Uint8Array(bytes))) throw wrongType();

        // Reading a photo uses a model: the school's AI allowance pays for it.
        const paid = isImage(contentType);
        const estimate = paid ? costMicros(VISION_MODEL, VISION_ESTIMATE) : 0;
        const month = paid ? await reserveSpend(c, db, estimate) : null;
        let text = '';
        let error: string | null = null;
        let cost = 0;
        try {
          const read = await extractAttachment(c.env, bytes, contentType, fileName);
          text = read.text;
          if (read.usage) {
            cost = costMicros(read.usage.model, read.usage);
            await db.query
              .insertInto('ai_usage')
              .values({
                school_id: schoolId,
                user_id: userId,
                task: 'chat_file',
                model: read.usage.model,
                input_tokens: read.usage.inputTokens,
                output_tokens: read.usage.outputTokens,
                cost_micros: cost,
                request_id: c.var.requestId,
              })
              .execute();
          }
          if (!text) error = 'No text could be read from this file.';
        } catch (err) {
          log('warn', 'ai_file_extract_failed', errorFields(err));
          error = 'This file could not be read. Try a clearer copy or another format.';
        } finally {
          if (month) await settleSpend(db, month, estimate, cost, c.var.requestId);
        }

        const id = crypto.randomUUID();
        const key = fileKey(schoolId, id);
        await c.env.FILES.put(key, bytes, { httpMetadata: { contentType } });
        const values = {
          id,
          school_id: schoolId,
          user_id: userId,
          file_name: safeFileName(fileName).slice(0, 200) || 'file',
          content_type: contentType,
          size_bytes: bytes.byteLength,
          file_key: key,
          text,
          status: error ? ('failed' as const) : ('ready' as const),
          error,
        };
        try {
          await db.query.insertInto('ai_attachments').values(values).execute();
        } catch (err) {
          await c.env.FILES.delete(key);
          throw err;
        }
        return { ...values, created_at: now };
      });
      return c.json(routes.aiAttachmentUpload.response.parse({ attachment: toAttachment(row) }));
    },
  )

  .get(routes.aiAttachment.path, validate('param', AiAttachmentParams), async (c) => {
    const { schoolId, attachmentId } = c.req.valid('param');
    const row = await inSchool(c, schoolId, 'ai.use', (db) =>
      db.query
        .selectFrom('ai_attachments')
        .select(ATTACHMENT_COLUMNS)
        .where('user_id', '=', c.var.user.id)
        .where('school_id', '=', schoolId)
        .where('id', '=', attachmentId)
        .executeTakeFirst(),
    );
    if (!row) throw notFound();
    return c.json(routes.aiAttachment.response.parse({ attachment: toAttachment(row) }));
  })

  .delete(routes.aiAttachmentDelete.path, validate('param', AiAttachmentParams), async (c) => {
    const { schoolId, attachmentId } = c.req.valid('param');
    const key = await inSchool(c, schoolId, 'ai.use', async (db) => {
      const gone = await db.query
        .deleteFrom('ai_attachments')
        .where('user_id', '=', c.var.user.id)
        .where('school_id', '=', schoolId)
        .where('id', '=', attachmentId)
        .returning('file_key')
        .executeTakeFirst();
      return gone?.file_key ?? null;
    });
    if (!key) throw notFound();
    await c.env.FILES.delete(key);
    return c.json({ ok: true as const });
  })

  .get(routes.aiQuestionDraft.path, validate('param', QuestionDraftParams), async (c) => {
    const { schoolId, draftId } = c.req.valid('param');
    const userId = c.var.user.id;
    const row = await inSchool(c, schoolId, 'ai.use', async (db) => {
      const draft = await db.query
        .selectFrom('ai_question_drafts')
        .select(['id', 'title', 'questions', 'created_at', 'attachment_id'])
        .select(['kind', 'status', 'spec', 'error'])
        .where('user_id', '=', userId)
        .where('school_id', '=', schoolId)
        .where('id', '=', draftId)
        .executeTakeFirst();
      const file = draft?.attachment_id
        ? await db.query
            .selectFrom('ai_attachments')
            .select('file_name')
            .where('user_id', '=', userId)
            .where('school_id', '=', schoolId)
            .where('id', '=', draft.attachment_id)
            .executeTakeFirst()
        : undefined;
      return draft && { ...draft, file_name: file?.file_name ?? null };
    });
    if (!row) throw new ApiError(404, 'draft_not_found', 'That draft no longer exists.');
    const questions = z.array(DraftedQuestion).catch([]).parse(JSON.parse(row.questions));
    return c.json(
      routes.aiQuestionDraft.response.parse({
        draft: {
          id: row.id,
          title: row.title,
          fileName: row.file_name,
          questions,
          createdAt: row.created_at,
          // Chapter drafts (forge/) are written in chunks.
          kind: row.kind,
          status: row.status,
          target: row.spec ? Number(JSON.parse(row.spec).count) || null : null,
          error: row.error,
        },
      }),
    );
  });
