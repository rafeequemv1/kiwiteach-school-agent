import * as z from 'zod';
import type { RouteSpec } from './contract';
import { DifficultySchema, QuestionKindSchema } from './question-bank';

/**
 * Around class tests: a school's test folders, a chapter's topics, how much of
 * the question bank a school has used (Settings → Database), and exam
 * blueprints (the old app's exam paper profiles).
 */

const Ok = z.object({ ok: z.literal(true) });
const Id = z.string().min(1).max(64);

// Folders

export const TestFolder = z.object({
  id: z.string(),
  name: z.string(),
  parentId: z.string().nullable(),
  createdAt: z.number(),
});
export const TestFoldersResponse = z.object({ folders: z.array(TestFolder) });
export const FolderName = z.string().trim().min(1).max(120);
export const CreateFolderBody = z.strictObject({
  name: FolderName,
  parentId: z.uuid().nullable().default(null),
});
export const RenameFolderBody = z.strictObject({ name: FolderName });
export const FolderParams = z.object({ schoolId: z.uuid(), folderId: z.uuid() });
export const FolderResponse = z.object({ folder: TestFolder });
/** How deep folders nest: a folder in a folder in a folder. */
export const MAX_FOLDER_DEPTH = 3;

// Topics within a chapter (for topic-level picks)

export const ChapterTopicsParams = z.object({ schoolId: z.uuid(), chapterId: Id });
export const ChapterTopicsResponse = z.object({
  topics: z.array(z.object({ topic: z.string(), count: z.number(), unused: z.number() })),
});

// Question bank use (Settings → Database)

export const BankUsageQuery = z.object({ classId: z.uuid().optional() });
const UsageCounts = { available: z.number(), used: z.number(), remaining: z.number() };
export const BankUsageResponse = z.object({
  collections: z.array(z.object({ id: z.string(), name: z.string(), ...UsageCounts })),
  chapters: z.array(
    z.object({
      id: z.string(),
      collectionId: z.string(),
      name: z.string(),
      className: z.string().nullable(),
      subjectName: z.string().nullable(),
      ...UsageCounts,
    }),
  ),
});

// Blueprints

const Percent = z.number().int().min(0).max(100);
export const BlueprintSubject = z.strictObject({
  /** Matched to the bank's subject names; Botany and Zoology also match Biology chapters of that branch. */
  subject: z.string().trim().min(1).max(80),
  count: z.number().int().min(1).max(200),
  /** Only chapters whose class contains this (e.g. "12"). */
  className: z.string().trim().max(40).optional(),
  /** Chapter weights by name (default 1; 0 leaves a chapter out). */
  chapters: z
    .array(
      z.strictObject({
        name: z.string().trim().min(1).max(200),
        weight: z.number().int().min(0).max(10),
      }),
    )
    .max(100)
    .optional(),
});
const percentTotal = (mix: Record<string, number | undefined>) =>
  Object.values(mix).reduce<number>((a, b) => a + (b ?? 0), 0) <= 100;
export const BlueprintSpec = z.strictObject({
  subjects: z.array(BlueprintSubject).min(1).max(12),
  /** Percent of the paper at each difficulty. */
  difficulty: z
    .partialRecord(DifficultySchema, Percent)
    .refine(percentTotal, 'Percentages add up to more than 100.')
    .optional(),
  /** Percent of the paper in each question style. */
  styles: z
    .partialRecord(QuestionKindSchema.exclude(['other']), Percent)
    .refine(percentTotal, 'Percentages add up to more than 100.')
    .optional(),
  figureCount: z.number().int().min(0).max(200).optional(),
});
export type BlueprintSpec = z.infer<typeof BlueprintSpec>;

export const Blueprint = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  spec: BlueprintSpec,
  totalQuestions: z.number(),
  sortOrder: z.number(),
});
export const BlueprintsResponse = z.object({ blueprints: z.array(Blueprint) });
export const BlueprintBody = z.strictObject({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).nullable().default(null),
  spec: BlueprintSpec,
  sortOrder: z.number().int().min(0).max(1000).default(0),
});
export const BlueprintParams = z.object({ blueprintId: z.uuid() });
export const BlueprintResponse = z.object({ blueprint: Blueprint });

export const ExpandBlueprintParams = z.object({ schoolId: z.uuid(), blueprintId: z.uuid() });
export const ExpandBlueprintBody = z.strictObject({ collectionId: Id });
export const ExpandBlueprintResponse = z.object({
  /** Chapter counts for the creator, in subject then chapter order. */
  picks: z.array(
    z.object({
      chapterId: z.string(),
      chapterName: z.string(),
      subjectName: z.string().nullable(),
      className: z.string().nullable(),
      count: z.number(),
      questionCount: z.number(),
    }),
  ),
  /** Blueprint subjects with no chapter in this collection. */
  missingSubjects: z.array(z.string()),
});

export const classTestWorkflowRoutes = {
  testFolders: {
    method: 'GET',
    path: '/api/schools/:schoolId/test-folders',
    response: TestFoldersResponse,
  },
  createTestFolder: {
    method: 'POST',
    path: '/api/schools/:schoolId/test-folders',
    body: CreateFolderBody,
    response: FolderResponse,
  },
  renameTestFolder: {
    method: 'PATCH',
    path: '/api/schools/:schoolId/test-folders/:folderId',
    body: RenameFolderBody,
    response: FolderResponse,
  },
  deleteTestFolder: {
    method: 'DELETE',
    path: '/api/schools/:schoolId/test-folders/:folderId',
    response: Ok,
  },
  chapterTopics: {
    method: 'GET',
    path: '/api/schools/:schoolId/question-bank/chapters/:chapterId/topics',
    response: ChapterTopicsResponse,
  },
  bankUsage: {
    method: 'GET',
    path: '/api/schools/:schoolId/question-bank/usage',
    query: BankUsageQuery,
    response: BankUsageResponse,
  },
  blueprints: {
    method: 'GET',
    path: '/api/blueprints',
    response: BlueprintsResponse,
  },
  expandBlueprint: {
    method: 'POST',
    path: '/api/schools/:schoolId/blueprints/:blueprintId/expand',
    body: ExpandBlueprintBody,
    response: ExpandBlueprintResponse,
  },
  createBlueprint: {
    method: 'POST',
    path: '/api/admin/blueprints',
    body: BlueprintBody,
    response: BlueprintResponse,
  },
  updateBlueprint: {
    method: 'PATCH',
    path: '/api/admin/blueprints/:blueprintId',
    body: BlueprintBody,
    response: BlueprintResponse,
  },
  deleteBlueprint: {
    method: 'DELETE',
    path: '/api/admin/blueprints/:blueprintId',
    response: Ok,
  },
} as const satisfies Record<string, RouteSpec>;
