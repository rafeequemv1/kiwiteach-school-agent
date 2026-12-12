import type { TenantDb } from '@kiwiteach/db';
import {
  EditKnowledgeBaseBody,
  KB_FILE_DOWNLOAD_PATH,
  KB_FILE_MAX_BYTES,
  KB_FILE_TYPES,
  KbFileParams,
  KbFilesQuery,
  type KbFileType,
  KbFileUploadQuery,
  KbParams,
  NewKnowledgeBaseBody,
  routes,
  safeFileName,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { sql } from 'kysely';
import type { AppEnv } from '../env';
import { ApiError, errorResponse } from '../errors';
import { checkPlace, fileResponse } from '../lib/materials';
import { asPlatform } from '../lib/tenant';
import { validate } from '../lib/validate';
import { platformAudit } from '../platform/audit';
import { extractInto, FILE_COLUMNS, fileKey, readFileRow, sniffKbFile, toKbFile } from './files';

/**
 * Knowledge bases for KiwiTeach operators (decision 0024): create, rename and
 * delete collections, and upload, read and remove each chapter's context
 * files. Chapters are added with the syllabus routes (content-syllabus.ts).
 */

const OPERATOR = ['operator'] as const;
const ok = { ok: true } as const;
const TEXT_PREVIEW = 20_000;
const tooLarge = () => new ApiError(413, 'kb_file_size', 'Use a file under 25 MB.');
const wrongType = () => new ApiError(415, 'kb_file_type', 'Use a PDF, Word, .txt or .md file.');

async function listBases(db: TenantDb, kbId?: string) {
  let q = db.query
    .selectFrom('knowledge_bases as k')
    .select((eb) => [
      'k.id',
      'k.name',
      'k.description',
      'k.exam',
      'k.is_catalog',
      eb
        .selectFrom('chapters as c')
        .select(eb.fn.countAll<number>().as('n'))
        .whereRef('c.kb_id', '=', 'k.id')
        .as('chapters'),
      eb
        .selectFrom('kb_files as f')
        .select(eb.fn.countAll<number>().as('n'))
        .whereRef('f.kb_id', '=', 'k.id')
        .as('files'),
      eb
        .selectFrom('question_bank_neet as q')
        .innerJoin('chapters as qc', 'qc.id', 'q.chapter_id')
        .select(eb.fn.countAll<number>().as('n'))
        .whereRef('qc.kb_id', '=', 'k.id')
        .where('q.retired_at', 'is', null)
        .as('questions'),
    ])
    .orderBy('k.name');
  if (kbId) q = q.where('k.id', '=', kbId);
  const rows = await q.execute();
  return rows.map((k) => ({
    id: k.id,
    name: k.name,
    description: k.description,
    exam: k.exam,
    isCatalog: k.is_catalog === 1,
    chapterCount: Number(k.chapters ?? 0),
    fileCount: Number(k.files ?? 0),
    questionCount: Number(k.questions ?? 0),
  }));
}

async function oneBase(db: TenantDb, kbId: string) {
  const [base] = await listBases(db, kbId);
  if (!base) throw new ApiError(404, 'collection_not_found', 'Collection not found.');
  return base;
}

export const knowledgeBaseRoutes = new Hono<AppEnv>()
  .get(routes.kbList.path, async (c) => {
    const bases = await asPlatform(c, OPERATOR, (db) => listBases(db));
    return c.json(routes.kbList.response.parse({ bases }));
  })

  .post(routes.kbCreate.path, validate('json', NewKnowledgeBaseBody), async (c) => {
    const body = c.req.valid('json');
    const base = await asPlatform(c, OPERATOR, async (db) => {
      const id = crypto.randomUUID();
      await db.query
        .insertInto('knowledge_bases')
        .values({
          id,
          user_id: c.var.user.id,
          name: body.name,
          description: body.description || null,
          exam: body.exam || null,
          created_at: new Date().toISOString(),
          is_catalog: 0,
        })
        .execute();
      await platformAudit(c, db, 'knowledge.create', id);
      return oneBase(db, id);
    });
    return c.json(routes.kbCreate.response.parse({ base }));
  })

  .patch(
    routes.kbEdit.path,
    validate('param', KbParams),
    validate('json', EditKnowledgeBaseBody),
    async (c) => {
      const { kbId } = c.req.valid('param');
      const body = c.req.valid('json');
      const base = await asPlatform(c, OPERATOR, async (db) => {
        await oneBase(db, kbId);
        const set = {
          ...(body.name !== undefined && { name: body.name }),
          ...(body.description !== undefined && { description: body.description || null }),
          ...(body.exam !== undefined && { exam: body.exam || null }),
        };
        if (Object.keys(set).length > 0) {
          await db.batch([
            db.query.updateTable('knowledge_bases').set(set).where('id', '=', kbId),
            // Chapters carry their collection's name too (as in the old app).
            db.query
              .updateTable('chapters')
              .set({ kb_name: body.name ?? sql<string>`kb_name` })
              .where('kb_id', '=', kbId),
          ]);
        }
        return oneBase(db, kbId);
      });
      return c.json(routes.kbEdit.response.parse({ base }));
    },
  )

  .delete(routes.kbDelete.path, validate('param', KbParams), async (c) => {
    const { kbId } = c.req.valid('param');
    const keys = await asPlatform(c, OPERATOR, async (db) => {
      const base = await oneBase(db, kbId);
      const anyQuestion = await db.query
        .selectFrom('question_bank_neet as q')
        .innerJoin('chapters as ch', 'ch.id', 'q.chapter_id')
        .select('q.id')
        .where('ch.kb_id', '=', kbId)
        .limit(1)
        .executeTakeFirst();
      if (anyQuestion || base.questionCount > 0) {
        throw new ApiError(
          409,
          'kb_has_questions',
          'This collection has questions. Retire or move them before deleting it.',
        );
      }
      const [files, materials] = await Promise.all([
        db.query
          .selectFrom('kb_files as f')
          .select(['f.file_key', 'f.text_key'])
          .where('f.kb_id', '=', kbId)
          .execute(),
        db.query
          .selectFrom('study_materials as m')
          .select('m.file_key')
          .where('m.kb_id', '=', kbId)
          .execute(),
      ]);
      // Files, materials, grants, prompt sets, jobs and drafts go with the collection (foreign keys).
      await db.batch([
        db.query.deleteFrom('chapters').where('kb_id', '=', kbId),
        db.query.deleteFrom('knowledge_bases').where('id', '=', kbId),
      ]);
      await platformAudit(c, db, 'knowledge.delete', kbId, { name: base.name });
      return [
        ...files.flatMap((f) => [f.file_key, f.text_key]),
        ...materials.map((m) => m.file_key),
      ].filter((k): k is string => Boolean(k));
    });
    if (keys.length > 0) c.executionCtx.waitUntil(c.env.FILES.delete(keys));
    return c.json(routes.kbDelete.response.parse(ok));
  })

  .get(
    routes.kbFiles.path,
    validate('param', KbParams),
    validate('query', KbFilesQuery),
    async (c) => {
      const { kbId } = c.req.valid('param');
      const { chapterId } = c.req.valid('query');
      const rows = await asPlatform(c, OPERATOR, async (db) => {
        await checkPlace(db, kbId, null);
        let q = db.query
          .selectFrom('kb_files as f')
          .select(FILE_COLUMNS)
          .where('f.kb_id', '=', kbId);
        if (chapterId) q = q.where('f.chapter_id', '=', chapterId);
        return q.orderBy('f.created_at', 'desc').limit(500).execute();
      });
      return c.json(routes.kbFiles.response.parse({ files: rows.map(toKbFile) }));
    },
  )

  .post(
    routes.kbFileUpload.path,
    // Exempt from the app-wide 64 KB limit (app.ts); this is the upload's own.
    bodyLimit({ maxSize: KB_FILE_MAX_BYTES, onError: (c) => errorResponse(c, tooLarge()) }),
    validate('query', KbFileUploadQuery),
    async (c) => {
      const query = c.req.valid('query');
      const type = c.req.header('content-type')?.split(';')[0]?.trim().toLowerCase() ?? '';
      if (!(KB_FILE_TYPES as readonly string[]).includes(type)) throw wrongType();
      if (Number(c.req.header('content-length') ?? 0) > KB_FILE_MAX_BYTES) throw tooLarge();
      const contentType = type as KbFileType;
      const file = await asPlatform(c, OPERATOR, async (db) => {
        await checkPlace(db, query.kbId, query.chapterId);
        const bytes = await c.req.arrayBuffer();
        if (bytes.byteLength === 0) throw new ApiError(400, 'kb_file_empty', 'The file is empty.');
        if (bytes.byteLength > KB_FILE_MAX_BYTES) throw tooLarge();
        if (!sniffKbFile(contentType, new Uint8Array(bytes))) throw wrongType();
        const id = crypto.randomUUID();
        const key = fileKey(query.kbId, id);
        const row = {
          id,
          kb_id: query.kbId,
          chapter_id: query.chapterId,
          file_name: safeFileName(query.fileName),
          content_type: contentType,
          size_bytes: bytes.byteLength,
          file_key: key,
          created_by: c.var.user.id,
        };
        await c.env.FILES.put(key, bytes, { httpMetadata: { contentType } });
        try {
          await db.query.insertInto('kb_files').values(row).execute();
        } catch (err) {
          await c.env.FILES.delete(key);
          throw err;
        }
        await extractInto(c.env, db, row, bytes);
        return toKbFile(await readFileRow(db, id));
      });
      return c.json(routes.kbFileUpload.response.parse({ file }));
    },
  )

  .post(routes.kbFileExtract.path, validate('param', KbFileParams), async (c) => {
    const { fileId } = c.req.valid('param');
    const file = await asPlatform(c, OPERATOR, async (db) => {
      const row = await readFileRow(db, fileId);
      const object = await c.env.FILES.get(row.file_key);
      if (!object) throw new ApiError(404, 'kb_file_not_found', 'File not found.');
      await extractInto(c.env, db, row, await object.arrayBuffer());
      return toKbFile(await readFileRow(db, fileId));
    });
    return c.json(routes.kbFileExtract.response.parse({ file }));
  })

  .get(routes.kbFileText.path, validate('param', KbFileParams), async (c) => {
    const { fileId } = c.req.valid('param');
    const row = await asPlatform(c, OPERATOR, (db) => readFileRow(db, fileId));
    const object = row.text_key ? await c.env.FILES.get(row.text_key) : null;
    const text = object ? await object.text() : '';
    return c.json(
      routes.kbFileText.response.parse({
        text: text.slice(0, TEXT_PREVIEW),
        chars: text.length,
        truncated: text.length > TEXT_PREVIEW,
      }),
    );
  })

  .get(KB_FILE_DOWNLOAD_PATH, validate('param', KbFileParams), async (c) => {
    const { fileId } = c.req.valid('param');
    const row = await asPlatform(c, OPERATOR, (db) => readFileRow(db, fileId));
    const object = await c.env.FILES.get(row.file_key);
    if (!object) throw new ApiError(404, 'kb_file_not_found', 'File not found.');
    return fileResponse(object, row.file_name, row.content_type);
  })

  .delete(routes.kbFileDelete.path, validate('param', KbFileParams), async (c) => {
    const { fileId } = c.req.valid('param');
    const row = await asPlatform(c, OPERATOR, async (db) => {
      const found = await readFileRow(db, fileId);
      await db.query.deleteFrom('kb_files').where('id', '=', fileId).execute();
      return found;
    });
    const keys = [row.file_key, row.text_key].filter((k): k is string => Boolean(k));
    c.executionCtx.waitUntil(c.env.FILES.delete(keys));
    return c.json(routes.kbFileDelete.response.parse(ok));
  });
