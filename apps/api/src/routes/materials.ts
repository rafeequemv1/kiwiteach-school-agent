import {
  ADMIN_MATERIAL_FILE_PATH,
  AdminMaterialsQuery,
  EditMaterialBody,
  MATERIAL_MAX_BYTES,
  MATERIAL_TYPES,
  MaterialParams,
  type MaterialType,
  MaterialUploadQuery,
  materialKindOf,
  NewMaterialBody,
  routes,
  SCHOOL_MATERIAL_FILE_PATH,
  SchoolMaterialParams,
  SchoolMaterialsQuery,
  SchoolParams,
  safeFileName,
  sniffMaterial,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import type { AppEnv } from '../env';
import { ApiError, errorResponse } from '../errors';
import { checkPlace, fileResponse, MATERIAL_COLUMNS, toMaterial } from '../lib/materials';
import { asPlatform, inSchool } from '../lib/tenant';
import { validate } from '../lib/validate';

/**
 * Study materials (decision 0023). Operators publish files, links and notes
 * for a collection; a school's staff list and download those of the
 * collections the school may use (school_question_banks, as for questions).
 * Files are streamed by these routes only, after the same checks.
 */

const OPERATOR = ['operator'] as const;
const ok = { ok: true } as const;
const tooLarge = () => new ApiError(413, 'material_size', 'Use a file under 50 MB.');

export const materialRoutes = new Hono<AppEnv>()
  .get(
    routes.schoolMaterials.path,
    validate('param', SchoolParams),
    validate('query', SchoolMaterialsQuery),
    async (c) => {
      const { schoolId } = c.req.valid('param');
      const { kbId, chapterId } = c.req.valid('query');
      const rows = await inSchool(c, schoolId, 'questions.read', async (db) => {
        const bank = await db.query
          .selectFrom('school_question_banks as a')
          .select('a.kb_id')
          .where('a.school_id', '=', schoolId)
          .where('a.kb_id', '=', kbId)
          .executeTakeFirst();
        if (!bank) throw new ApiError(404, 'collection_not_found', 'Collection not found.');
        let q = db.query
          .selectFrom('school_question_banks as a')
          .innerJoin('study_materials as m', 'm.kb_id', 'a.kb_id')
          .leftJoin('chapters as ch', (j) =>
            j.onRef('ch.id', '=', 'm.chapter_id').onRef('ch.kb_id', '=', 'a.kb_id'),
          )
          .select([...MATERIAL_COLUMNS, 'ch.name as chapter_name'])
          .where('a.school_id', '=', schoolId)
          .where('a.kb_id', '=', kbId);
        if (chapterId) {
          q = q.where((eb) =>
            eb.or([eb('m.chapter_id', '=', chapterId), eb('m.chapter_id', 'is', null)]),
          );
        }
        return q.orderBy('m.created_at', 'desc').limit(200).execute();
      });
      // No browser caching: a newly published material shows on the next look.
      c.header('cache-control', 'private, no-cache');
      return c.json(routes.schoolMaterials.response.parse({ materials: rows.map(toMaterial) }));
    },
  )

  .get(SCHOOL_MATERIAL_FILE_PATH, validate('param', SchoolMaterialParams), async (c) => {
    const { schoolId, materialId } = c.req.valid('param');
    const row = await inSchool(c, schoolId, 'questions.read', (db) =>
      db.query
        .selectFrom('school_question_banks as a')
        .innerJoin('study_materials as m', 'm.kb_id', 'a.kb_id')
        .select(['m.file_key', 'm.file_name', 'm.content_type'])
        .where('a.school_id', '=', schoolId)
        .where('m.id', '=', materialId)
        .executeTakeFirst(),
    );
    return sendFile(c.env.FILES, row);
  })

  .get(routes.adminMaterials.path, validate('query', AdminMaterialsQuery), async (c) => {
    const { kbId, chapterId } = c.req.valid('query');
    const rows = await asPlatform(c, OPERATOR, (db) => {
      let q = db.query
        .selectFrom('study_materials as m')
        .leftJoin('chapters as ch', 'ch.id', 'm.chapter_id')
        .select([...MATERIAL_COLUMNS, 'ch.name as chapter_name'])
        .where('m.kb_id', '=', kbId);
      if (chapterId) q = q.where('m.chapter_id', '=', chapterId);
      return q.orderBy('m.created_at', 'desc').limit(500).execute();
    });
    return c.json(routes.adminMaterials.response.parse({ materials: rows.map(toMaterial) }));
  })

  .get(ADMIN_MATERIAL_FILE_PATH, validate('param', MaterialParams), async (c) => {
    const { materialId } = c.req.valid('param');
    const row = await asPlatform(c, OPERATOR, (db) =>
      db.query
        .selectFrom('study_materials as m')
        .select(['m.file_key', 'm.file_name', 'm.content_type'])
        .where('m.id', '=', materialId)
        .executeTakeFirst(),
    );
    return sendFile(c.env.FILES, row);
  })

  .post(routes.createMaterial.path, validate('json', NewMaterialBody), async (c) => {
    const body = c.req.valid('json');
    const userId = c.var.user.id;
    const material = await asPlatform(c, OPERATOR, async (db) => {
      await checkPlace(db, body.kbId, body.chapterId);
      const row = {
        id: crypto.randomUUID(),
        kb_id: body.kbId,
        chapter_id: body.chapterId,
        kind: body.kind,
        title: body.title,
        description: body.description || null,
        url: body.kind === 'link' ? body.url : null,
        body: body.kind === 'note' ? body.body : null,
        created_by: userId,
      };
      await db.query.insertInto('study_materials').values(row).execute();
      return loadMaterial(db, row.id);
    });
    return c.json(routes.createMaterial.response.parse({ material }));
  })

  .post(
    routes.uploadMaterial.path,
    // Exempt from the app-wide 64 KB limit (app.ts); this is the upload's own.
    bodyLimit({ maxSize: MATERIAL_MAX_BYTES, onError: (c) => errorResponse(c, tooLarge()) }),
    validate('query', MaterialUploadQuery),
    async (c) => {
      const query = c.req.valid('query');
      const type = c.req.header('content-type')?.split(';')[0]?.trim().toLowerCase() ?? '';
      if (!(MATERIAL_TYPES as readonly string[]).includes(type)) {
        throw new ApiError(415, 'material_type', 'Use a PDF, PNG, JPEG or WebP file.');
      }
      if (Number(c.req.header('content-length') ?? 0) > MATERIAL_MAX_BYTES) throw tooLarge();
      const contentType = type as MaterialType;
      const chapterId = query.chapterId ?? null;
      const userId = c.var.user.id;
      const material = await asPlatform(c, OPERATOR, async (db) => {
        await checkPlace(db, query.kbId, chapterId);
        const bytes = await c.req.arrayBuffer();
        if (bytes.byteLength === 0) {
          throw new ApiError(400, 'material_empty', 'The file is empty.');
        }
        if (bytes.byteLength > MATERIAL_MAX_BYTES) throw tooLarge();
        if (!sniffMaterial(contentType, new Uint8Array(bytes, 0, Math.min(16, bytes.byteLength)))) {
          throw new ApiError(415, 'material_type', 'Use a PDF, PNG, JPEG or WebP file.');
        }
        const id = crypto.randomUUID();
        const key = `study-materials/${query.kbId}/${id}`;
        await c.env.FILES.put(key, bytes, { httpMetadata: { contentType } });
        try {
          await db.query
            .insertInto('study_materials')
            .values({
              id,
              kb_id: query.kbId,
              chapter_id: chapterId,
              kind: materialKindOf(contentType),
              title: query.title,
              description: query.description || null,
              file_key: key,
              file_name: safeFileName(query.fileName),
              content_type: contentType,
              size_bytes: bytes.byteLength,
              created_by: userId,
            })
            .execute();
        } catch (err) {
          await c.env.FILES.delete(key);
          throw err;
        }
        return loadMaterial(db, id);
      });
      return c.json(routes.uploadMaterial.response.parse({ material }));
    },
  )

  .patch(
    routes.editMaterial.path,
    validate('param', MaterialParams),
    validate('json', EditMaterialBody),
    async (c) => {
      const { materialId } = c.req.valid('param');
      const body = c.req.valid('json');
      const material = await asPlatform(c, OPERATOR, async (db) => {
        const was = await loadMaterial(db, materialId);
        if (body.chapterId) await checkPlace(db, was.kbId, body.chapterId);
        if (body.url !== undefined && was.kind !== 'link') {
          throw new ApiError(400, 'material_kind', 'Only a link has a web address.');
        }
        if (body.body !== undefined && was.kind !== 'note') {
          throw new ApiError(400, 'material_kind', 'Only a note has text.');
        }
        await db.query
          .updateTable('study_materials')
          .set({
            ...(body.title !== undefined && { title: body.title }),
            ...(body.description !== undefined && { description: body.description || null }),
            ...(body.chapterId !== undefined && { chapter_id: body.chapterId }),
            ...(body.url !== undefined && { url: body.url }),
            ...(body.body !== undefined && { body: body.body }),
            updated_at: Math.floor(Date.now() / 1000),
          })
          .where('id', '=', materialId)
          .execute();
        return loadMaterial(db, materialId);
      });
      return c.json(routes.editMaterial.response.parse({ material }));
    },
  )

  .delete(routes.deleteMaterial.path, validate('param', MaterialParams), async (c) => {
    const { materialId } = c.req.valid('param');
    const key = await asPlatform(c, OPERATOR, async (db) => {
      const row = await db.query
        .selectFrom('study_materials as m')
        .select('m.file_key')
        .where('m.id', '=', materialId)
        .executeTakeFirst();
      if (!row) throw new ApiError(404, 'material_not_found', 'Material not found.');
      await db.query.deleteFrom('study_materials').where('id', '=', materialId).execute();
      return row.file_key;
    });
    if (key) c.executionCtx.waitUntil(c.env.FILES.delete(key));
    return c.json(routes.deleteMaterial.response.parse(ok));
  });

async function loadMaterial(db: Parameters<typeof checkPlace>[0], id: string) {
  const row = await db.query
    .selectFrom('study_materials as m')
    .leftJoin('chapters as ch', 'ch.id', 'm.chapter_id')
    .select([...MATERIAL_COLUMNS, 'ch.name as chapter_name'])
    .where('m.id', '=', id)
    .executeTakeFirst();
  if (!row) throw new ApiError(404, 'material_not_found', 'Material not found.');
  return toMaterial(row);
}

async function sendFile(
  files: R2Bucket,
  row:
    | { file_key: string | null; file_name: string | null; content_type: string | null }
    | undefined,
) {
  if (!row?.file_key) throw new ApiError(404, 'material_not_found', 'Material not found.');
  const object = await files.get(row.file_key);
  if (!object) throw new ApiError(404, 'material_not_found', 'Material not found.');
  return fileResponse(
    object,
    row.file_name ?? 'material',
    row.content_type ?? 'application/octet-stream',
  );
}
