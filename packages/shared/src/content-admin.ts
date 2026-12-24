import * as z from 'zod';
import type { RouteSpec } from './contract';
import { DifficultySchema } from './question-bank';

/**
 * Content tools for KiwiTeach operators (decision 0016), continued: the
 * past-year question manager (over the question store, decision 0028) and the syllabus (chapters and topics of a
 * collection).
 */

const Ok = z.object({ ok: z.literal(true) });
const Id = z.string().min(1).max(64);
const Name = (max: number) => z.string().trim().min(1).max(max);
const HttpsUrl = z.url({ protocol: /^https$/ }).max(2000);

export const PyqQuery = z.object({
  /** An exam slug (neet, jee-main, ...); NEET when left out. */
  exam: z
    .string()
    .regex(/^[a-z0-9-]{2,40}$/)
    .optional(),
  year: z.coerce.number<number>().int().min(1980).max(2100).optional(),
  subject: z.string().trim().max(80).optional(),
  search: z.string().trim().max(100).optional(),
  limit: z.coerce.number<number>().int().min(1).max(50).default(20),
  cursor: z.string().max(512).optional(),
});

/** The manager works on one exam at a time (NEET unless named). */
export const PyqFacetsQuery = z.object({
  exam: z
    .string()
    .regex(/^[a-z0-9-]{2,40}$/)
    .default('neet'),
});

export const PyqQuestion = z.object({
  id: z.string(),
  year: z.number().nullable(),
  subjectName: z.string().nullable(),
  chapterName: z.string().nullable(),
  topicTag: z.string().nullable(),
  className: z.string().nullable(),
  questionText: z.string(),
  options: z.array(z.string()),
  correctIndex: z.number().nullable(),
  explanation: z.string().nullable(),
  difficulty: z.string().nullable(),
  sourceExam: z.string().nullable(),
  paperCode: z.string().nullable(),
  imageUrl: z.string().nullable(),
  examSlug: z.string(),
  questionNumber: z.number(),
  status: z.string(),
});
export type PyqQuestion = z.infer<typeof PyqQuestion>;

export const PyqListResponse = z.object({
  questions: z.array(PyqQuestion),
  total: z.number(),
  nextCursor: z.string().nullable(),
});

export const PyqFacetsResponse = z.object({
  years: z.array(z.object({ year: z.number(), count: z.number() })),
  subjects: z.array(z.object({ name: z.string(), count: z.number() })),
});

/** Papers kept private until they may be shown (draft exam papers), one line per exam and year. */
export const PaperDraftsResponse = z.object({
  papers: z.array(
    z.object({
      exam: z.string(),
      examName: z.string(),
      year: z.number(),
      questions: z.number(),
    }),
  ),
});
export const PaperDraftParams = z.object({
  exam: z.string().regex(/^[a-z0-9-]{2,40}$/),
  year: z.coerce.number<number>().int().min(1980).max(2100),
});
/** Rows as the test screen reads them (the past-paper row shape of the public API). */
export const PaperDraftResponse = z.array(z.looseObject({ id: z.string() }));

export const PyqBody = z
  .strictObject({
    year: z.number().int().min(1980).max(2100),
    subjectName: Name(80),
    chapterName: z.string().trim().max(200).default(''),
    topicTag: z.string().trim().max(200).default(''),
    className: z.string().trim().max(80).default(''),
    questionText: Name(20_000),
    options: z.array(Name(5_000)).min(2).max(6),
    correctIndex: z.number().int().min(0).max(5),
    explanation: z.string().trim().max(20_000).default(''),
    difficulty: DifficultySchema.nullable().default(null),
    sourceExam: z.string().trim().max(80).default('NEET'),
    paperCode: z.string().trim().max(40).default(''),
    imageUrl: HttpsUrl.nullable().default(null),
  })
  .refine((b) => b.correctIndex < b.options.length, {
    message: 'The answer must be one of the options.',
    path: ['correctIndex'],
  });
export const PyqParams = z.object({ pyqId: Id });
export const PyqResponse = z.object({ question: PyqQuestion });

export const ContentCollectionsResponse = z.object({
  collections: z.array(z.object({ id: z.string(), name: z.string(), isCatalog: z.boolean() })),
});

export const SyllabusTopic = z.object({ id: z.string(), name: z.string(), position: z.number() });
export const SyllabusChapter = z.object({
  id: z.string(),
  name: z.string(),
  className: z.string().nullable(),
  subjectName: z.string().nullable(),
  chapterNumber: z.number().nullable(),
  /** Questions in use (not retired). */
  questionCount: z.number(),
  retiredCount: z.number(),
  topics: z.array(SyllabusTopic),
  /** Concepts in the chapter's concept map (not counting skipped ones). */
  conceptCount: z.number().default(0),
  /** Topic names on the chapter's questions that are not in `topics` yet. */
  questionTopics: z.array(z.string()),
});
export type SyllabusChapter = z.infer<typeof SyllabusChapter>;
export const ChapterConcept = z.object({
  code: z.string(),
  section: z.string().nullable(),
  concept: z.string(),
  kind: z.string().nullable(),
  weight: z.number(),
  skipped: z.boolean(),
  note: z.string().nullable(),
  /** Bank questions that name this concept, by status. */
  questions: z.object({ total: z.number(), verified: z.number(), review: z.number() }),
});
export type ChapterConcept = z.infer<typeof ChapterConcept>;
export const ChapterConceptsResponse = z.object({
  concepts: z.array(ChapterConcept),
  /** Questions in the chapter that name no concept of the map. */
  untagged: z.number(),
});
export const SyllabusQuery = z.object({ kbId: Id });
export const SyllabusResponse = z.object({ chapters: z.array(SyllabusChapter) });

export const NewChapterBody = z.strictObject({
  kbId: Id,
  className: Name(80),
  subjectName: Name(80),
  name: Name(200),
});
export const ChapterParams = z.object({ chapterId: Id });
export const RenameChapterBody = z.strictObject({ name: Name(200) });
export const ReorderBody = z.strictObject({ ids: z.array(Id).min(1).max(90) });
export const NewTopicBody = z.strictObject({ name: Name(200) });
export const TopicParams = z.object({ topicId: Id });
export const RenameTopicBody = z.strictObject({
  name: Name(200),
  /** Also rename the topic on the chapter's questions. */
  renameOnQuestions: z.boolean().default(true),
});
export const IdResponse = z.object({ id: z.string() });

const BASE = '/api/admin/content';

export const contentAdminRoutes = {
  pyqFacets: {
    method: 'GET',
    path: '/api/admin/pyq/facets',
    query: PyqFacetsQuery,
    response: PyqFacetsResponse,
  },
  pyqList: { method: 'GET', path: '/api/admin/pyq', query: PyqQuery, response: PyqListResponse },
  createPyq: { method: 'POST', path: '/api/admin/pyq', body: PyqBody, response: PyqResponse },
  paperDrafts: {
    method: 'GET',
    path: '/api/admin/paper-drafts',
    response: PaperDraftsResponse,
  },
  paperDraft: {
    method: 'GET',
    path: '/api/admin/paper-drafts/:exam/:year',
    response: PaperDraftResponse,
  },
  editPyq: { method: 'PATCH', path: '/api/admin/pyq/:pyqId', body: PyqBody, response: PyqResponse },
  contentCollections: {
    method: 'GET',
    path: `${BASE}/collections`,
    response: ContentCollectionsResponse,
  },
  syllabus: {
    method: 'GET',
    path: `${BASE}/syllabus`,
    query: SyllabusQuery,
    response: SyllabusResponse,
  },
  chapterConcepts: {
    method: 'GET',
    path: `${BASE}/chapters/:chapterId/concepts`,
    response: ChapterConceptsResponse,
  },
  createChapter: {
    method: 'POST',
    path: `${BASE}/chapters`,
    body: NewChapterBody,
    response: IdResponse,
  },
  renameChapter: {
    method: 'PATCH',
    path: `${BASE}/chapters/:chapterId`,
    body: RenameChapterBody,
    response: Ok,
  },
  reorderChapters: {
    method: 'POST',
    path: `${BASE}/chapters/reorder`,
    body: ReorderBody,
    response: Ok,
  },
  createTopic: {
    method: 'POST',
    path: `${BASE}/chapters/:chapterId/topics`,
    body: NewTopicBody,
    response: IdResponse,
  },
  renameTopic: {
    method: 'PATCH',
    path: `${BASE}/topics/:topicId`,
    body: RenameTopicBody,
    response: Ok,
  },
  deleteTopic: { method: 'DELETE', path: `${BASE}/topics/:topicId`, response: Ok },
  reorderTopics: {
    method: 'POST',
    path: `${BASE}/chapters/:chapterId/topics/reorder`,
    body: ReorderBody,
    response: Ok,
  },
} as const satisfies Record<string, RouteSpec>;
