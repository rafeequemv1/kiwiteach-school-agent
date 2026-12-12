import type { TenantDb } from '@kiwiteach/db';
import { MAX_FOLDER_DEPTH } from '@kiwiteach/shared';
import * as z from 'zod';
import { ApiError } from '../../errors';
import { chunk, inChunks } from '../../lib/chunks';
import { blankCard, readTool, writeTool } from './types';

/** Class test folders from the chat: list them, make one, file tests in one. */

const MAX_FOLDERS = 60;

async function folders(db: TenantDb, schoolId: string) {
  return db.query
    .selectFrom('class_test_folders')
    .select(['id', 'name', 'parent_id'])
    .where('school_id', '=', schoolId)
    .orderBy('name')
    .limit(500)
    .execute();
}

/** A folder's name, or null for the top of Class Tests; 404 for another school's folder. */
export async function folderName(db: TenantDb, schoolId: string, folderId: string | null) {
  if (folderId === null) return null;
  const row = await db.query
    .selectFrom('class_test_folders')
    .select('name')
    .where('school_id', '=', schoolId)
    .where('id', '=', folderId)
    .executeTakeFirst();
  if (!row) throw new ApiError(404, 'folder_not_found', 'Folder not found.');
  return row.name;
}

export const listTestFolders = readTool({
  name: 'list_test_folders',
  kind: 'read',
  permission: 'tests.write',
  description:
    "Lists the school's class test folders with their ids, parent folder and how many tests each holds. Filter by words in the folder name.",
  parameters: {
    type: 'object',
    properties: { query: { type: 'string', description: 'Words in the folder name' } },
  },
  args: z.object({ query: z.string().max(80).optional() }),
  async run({ db, schoolId }, { query }) {
    const all = await folders(db, schoolId);
    const counts = await db.query
      .selectFrom('class_tests')
      .select((eb) => ['folder_id', eb.fn.countAll<number>().as('n')])
      .where('school_id', '=', schoolId)
      .where('folder_id', 'is not', null)
      .groupBy('folder_id')
      .execute();
    const tests = new Map(counts.map((r) => [r.folder_id, Number(r.n)]));
    const names = new Map(all.map((f) => [f.id, f.name]));
    const words = query?.trim().toLowerCase();
    const rows = words ? all.filter((f) => f.name.toLowerCase().includes(words)) : all;
    return {
      count: Math.min(rows.length, MAX_FOLDERS),
      detail: query ?? null,
      data: {
        folders: rows.slice(0, MAX_FOLDERS).map((f) => ({
          folderId: f.id,
          name: f.name,
          parent: f.parent_id ? (names.get(f.parent_id) ?? null) : null,
          tests: tests.get(f.id) ?? 0,
        })),
        more: rows.length > MAX_FOLDERS,
      },
    };
  },
});

const CreateArgs = z.object({
  name: z.string().trim().min(1).max(120),
  parentId: z.uuid().nullish(),
});

export const createTestFolderTool = writeTool({
  name: 'create_test_folder',
  kind: 'write',
  permission: 'tests.write',
  description:
    'Makes a class test folder (like New folder in Class Tests), optionally inside another folder (parentId from list_test_folders). The teacher must approve it first.',
  parameters: {
    type: 'object',
    properties: {
      name: { type: 'string', description: 'Folder name, e.g. "Optics"' },
      parentId: { type: 'string', description: 'Parent folder id; leave out for the top' },
    },
    required: ['name'],
  },
  args: CreateArgs,
  async propose({ db, schoolId }, args) {
    const parentId = args.parentId ?? null;
    const all = await folders(db, schoolId);
    const parents = new Map(all.map((f) => [f.id, f.parent_id]));
    if (parentId && !parents.has(parentId)) {
      throw new ApiError(404, 'folder_not_found', 'Folder not found.');
    }
    let depth = 1;
    for (let at: string | null | undefined = parentId; at; at = parents.get(at)) depth++;
    if (depth > MAX_FOLDER_DEPTH) {
      throw new ApiError(409, 'folder_too_deep', 'Folders nest at most three deep.');
    }
    const parent = all.find((f) => f.id === parentId)?.name ?? null;
    return {
      args: { ...args, parentId },
      card: blankCard(args.name, { change: { folder: parent } }),
    };
  },
  async execute({ db, schoolId, userId }, args) {
    const id = crypto.randomUUID();
    await db.query
      .insertInto('class_test_folders')
      .values({
        id,
        school_id: schoolId,
        parent_id: args.parentId ?? null,
        name: args.name,
        created_by: userId,
      })
      .execute();
    return {
      kind: 'change',
      tool: 'create_test_folder',
      name: args.name,
      count: null,
      day: null,
      at: null,
      id,
    };
  },
});

const MoveArgs = z.object({
  testIds: z.array(z.uuid()).min(1).max(50),
  /** null: back to the top of Class Tests. */
  folderId: z.uuid().nullable(),
});

export const moveTestsToFolderTool = writeTool({
  name: 'move_tests_to_folder',
  kind: 'write',
  permission: 'tests.write',
  description:
    'Moves class tests into a folder (folderId from list_test_folders), or back to the top with folderId null. Test ids come from list_class_tests. The teacher must approve it first.',
  parameters: {
    type: 'object',
    properties: {
      testIds: { type: 'array', items: { type: 'string' } },
      folderId: { type: ['string', 'null'], description: 'Folder id, or null for the top' },
    },
    required: ['testIds', 'folderId'],
  },
  args: MoveArgs,
  async propose({ db, schoolId }, args) {
    const ids = [...new Set(args.testIds)];
    const folder = await folderName(db, schoolId, args.folderId);
    const rows = await inChunks(ids, (part) =>
      db.query
        .selectFrom('class_tests')
        .select(['id', 'name'])
        .where('school_id', '=', schoolId)
        .where('id', 'in', part)
        .execute(),
    );
    if (rows.length !== ids.length) throw new ApiError(404, 'test_not_found', 'Test not found.');
    const names = rows.map((r) => r.name);
    return {
      args: { testIds: ids, folderId: args.folderId },
      card: blankCard(folder ?? names[0] ?? '', { change: { folder, tests: names } }),
    };
  },
  async execute({ db, schoolId }, args) {
    const folder = await folderName(db, schoolId, args.folderId);
    await db.batch(
      chunk(args.testIds).map((part) =>
        db.query
          .updateTable('class_tests')
          .set({ folder_id: args.folderId })
          .where('school_id', '=', schoolId)
          .where('id', 'in', part),
      ),
    );
    return {
      kind: 'change',
      tool: 'move_tests_to_folder',
      name: folder ?? '',
      count: args.testIds.length,
      day: null,
      at: null,
      id: args.folderId,
    };
  },
});
