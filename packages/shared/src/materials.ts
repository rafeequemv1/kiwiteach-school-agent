import * as z from 'zod';
import type { RouteSpec } from './contract';

/**
 * Study materials (decision 0023): PDFs, images, links and notes that
 * KiwiTeach operators publish for a question bank collection, optionally for
 * one chapter. A school's staff see the materials of the collections the
 * school may use, and download files through the Worker.
 */

const Ok = z.object({ ok: z.literal(true) });
const Id = z.string().min(1).max(64);
const Title = z.string().trim().min(1).max(200);
const Description = z.string().trim().max(2000).default('');
const HttpsUrl = z.url({ protocol: /^https$/ }).max(2000);

/** The old app's study-materials bucket allowed these, up to 50 MB. */
export const MATERIAL_MAX_BYTES = 50 * 1024 * 1024;
export const MATERIAL_TYPES = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'] as const;
export type MaterialType = (typeof MATERIAL_TYPES)[number];
export const MATERIAL_KINDS = ['pdf', 'image', 'link', 'note'] as const;
export const MaterialKind = z.enum(MATERIAL_KINDS);

/** The file's kind for a content type. */
export function materialKindOf(type: MaterialType): 'pdf' | 'image' {
  return type === 'application/pdf' ? 'pdf' : 'image';
}

/** True when the first bytes of a file are what its content type says. */
export function sniffMaterial(type: MaterialType, head: Uint8Array): boolean {
  const starts = (...bytes: number[]) => bytes.every((b, i) => head[i] === b);
  switch (type) {
    case 'application/pdf':
      return starts(0x25, 0x50, 0x44, 0x46, 0x2d); // %PDF-
    case 'image/png':
      return starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
    case 'image/jpeg':
      return starts(0xff, 0xd8, 0xff);
    case 'image/webp':
      return starts(0x52, 0x49, 0x46, 0x46) && head[8] === 0x57 && head[9] === 0x45;
  }
}

/** A file name safe to send back in Content-Disposition: no paths or control characters. */
export function safeFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? '';
  // biome-ignore lint/suspicious/noControlCharactersInRegex: removing them is the point
  const clean = base.replace(/[\u0000-\u001f\u007f"<>|:*?]/g, '').trim();
  return clean.slice(-200) || 'material';
}

export const Material = z.object({
  id: z.string(),
  kbId: z.string(),
  chapterId: z.string().nullable(),
  chapterName: z.string().nullable(),
  kind: MaterialKind,
  title: z.string(),
  description: z.string().nullable(),
  fileName: z.string().nullable(),
  contentType: z.string().nullable(),
  sizeBytes: z.number().nullable(),
  url: z.string().nullable(),
  body: z.string().nullable(),
  createdAt: z.number(),
});
export type Material = z.infer<typeof Material>;
export const MaterialsResponse = z.object({ materials: z.array(Material) });
export const MaterialResponse = z.object({ material: Material });

/** A school's materials of one collection; with a chapter, its own and the collection-wide ones. */
export const SchoolMaterialsQuery = z.object({ kbId: Id, chapterId: Id.optional() });
export const SchoolMaterialParams = z.object({ schoolId: z.uuid(), materialId: Id });

export const AdminMaterialsQuery = z.object({ kbId: Id, chapterId: Id.optional() });
export const MaterialParams = z.object({ materialId: Id });

/** A link or a note (files go up with the upload route). */
export const NewMaterialBody = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('link'),
    kbId: Id,
    chapterId: Id.nullable().default(null),
    title: Title,
    description: Description,
    url: HttpsUrl,
  }),
  z.strictObject({
    kind: z.literal('note'),
    kbId: Id,
    chapterId: Id.nullable().default(null),
    title: Title,
    description: Description,
    body: z.string().trim().min(1).max(20_000),
  }),
]);

/** A PDF or image: the file is the request body, its details are in the query. */
export const MaterialUploadQuery = z.object({
  kbId: Id,
  chapterId: Id.optional(),
  title: Title,
  description: Description,
  fileName: z.string().trim().min(1).max(200),
});

export const EditMaterialBody = z.strictObject({
  title: Title.optional(),
  description: z.string().trim().max(2000).optional(),
  chapterId: Id.nullable().optional(),
  url: HttpsUrl.optional(),
  body: z.string().trim().min(1).max(20_000).optional(),
});

/** File downloads stream the file, so they are paths rather than JSON routes. */
export const SCHOOL_MATERIAL_FILE_PATH = '/api/schools/:schoolId/materials/:materialId/file';
export const ADMIN_MATERIAL_FILE_PATH = '/api/admin/materials/:materialId/file';

export const materialRoutes = {
  schoolMaterials: {
    method: 'GET',
    path: '/api/schools/:schoolId/materials',
    query: SchoolMaterialsQuery,
    response: MaterialsResponse,
  },
  adminMaterials: {
    method: 'GET',
    path: '/api/admin/materials',
    query: AdminMaterialsQuery,
    response: MaterialsResponse,
  },
  createMaterial: {
    method: 'POST',
    path: '/api/admin/materials',
    body: NewMaterialBody,
    response: MaterialResponse,
  },
  uploadMaterial: {
    method: 'POST',
    path: '/api/admin/materials/upload',
    query: MaterialUploadQuery,
    response: MaterialResponse,
  },
  editMaterial: {
    method: 'PATCH',
    path: '/api/admin/materials/:materialId',
    body: EditMaterialBody,
    response: MaterialResponse,
  },
  deleteMaterial: {
    method: 'DELETE',
    path: '/api/admin/materials/:materialId',
    response: Ok,
  },
} as const satisfies Record<string, RouteSpec>;
