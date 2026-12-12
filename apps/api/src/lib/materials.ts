import type { TenantDb } from '@kiwiteach/db';
import { MATERIAL_KINDS, type Material } from '@kiwiteach/shared';
import { ApiError } from '../errors';

/** Study materials (decision 0023): shared by the operators' and the schools' routes. */

export const MATERIAL_COLUMNS = [
  'm.id',
  'm.kb_id',
  'm.chapter_id',
  'm.kind',
  'm.title',
  'm.description',
  'm.file_key',
  'm.file_name',
  'm.content_type',
  'm.size_bytes',
  'm.url',
  'm.body',
  'm.created_at',
] as const;

export interface MaterialRow {
  id: string;
  kb_id: string;
  chapter_id: string | null;
  kind: string;
  title: string;
  description: string | null;
  file_name: string | null;
  content_type: string | null;
  size_bytes: number | null;
  url: string | null;
  body: string | null;
  created_at: number;
  chapter_name?: string | null;
}

export function toMaterial(row: MaterialRow): Material {
  const kind = MATERIAL_KINDS.find((k) => k === row.kind) ?? 'note';
  return {
    id: row.id,
    kbId: row.kb_id,
    chapterId: row.chapter_id,
    chapterName: row.chapter_name ?? null,
    kind,
    title: row.title,
    description: row.description,
    fileName: row.file_name,
    contentType: row.content_type,
    sizeBytes: row.size_bytes,
    url: row.url,
    body: row.body,
    createdAt: row.created_at,
  };
}

/** Throws 404 unless the collection exists and, when given, the chapter is in it. */
export async function checkPlace(db: TenantDb, kbId: string, chapterId: string | null) {
  const kb = await db.query
    .selectFrom('knowledge_bases as k')
    .select('k.id')
    .where('k.id', '=', kbId)
    .executeTakeFirst();
  if (!kb) throw new ApiError(404, 'collection_not_found', 'Collection not found.');
  if (chapterId === null) return;
  const ch = await db.query
    .selectFrom('chapters as c')
    .select('c.id')
    .where('c.id', '=', chapterId)
    .where('c.kb_id', '=', kbId)
    .executeTakeFirst();
  if (!ch)
    throw new ApiError(404, 'material_chapter_not_found', 'That chapter is not in the collection.');
}

/** A stored file, sent as a download: never shown inline, never cached by shared caches. */
export function fileResponse(object: R2ObjectBody, fileName: string, contentType: string) {
  return new Response(object.body, {
    headers: {
      'content-type': contentType,
      'content-length': String(object.size),
      'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`,
      'cache-control': 'private, no-store',
      'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'none'; sandbox",
    },
  });
}

/**
 * The materials of a collection the school uses (404 if it does not), newest
 * first; with a chapter, that chapter's and the collection-wide ones. Shared
 * by the school materials route and the AI chat's list_study_materials tool.
 */
export async function schoolMaterials(
  db: TenantDb,
  schoolId: string,
  kbId: string,
  chapterId?: string | null,
) {
  const linked = await db.query
    .selectFrom('school_question_banks as a')
    .select('a.kb_id')
    .where('a.school_id', '=', schoolId)
    .where('a.kb_id', '=', kbId)
    .executeTakeFirst();
  if (!linked) throw new ApiError(404, 'collection_not_found', 'Collection not found.');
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
}
