import type { TenantDb } from '@kiwiteach/db';
import { mathErrors, normalizeQuestionText } from '@kiwiteach/questions/validate';
import {
  normalizeSubject,
  type QuestionImportBody,
  type QuestionImportItem,
  stemHash,
} from '@kiwiteach/shared';
import type { Compilable } from 'kysely';
import { ApiError } from '../errors';
import { chunk, inChunks } from './chunks';
import { forgetEmbeddings } from './embeddings';
import {
  contentHash,
  findOrCreatePaper,
  storeFor,
  syllabusChapters,
  toStoredOptions,
  unixNow,
} from './question-store';

/**
 * Importing questions into the question store (decision 0028): any source,
 * optionally as a numbered paper (a PYQ paper) and for one or more exams.
 * Idempotent: a paper's question is matched by its number, other questions by
 * their content hash within the exam, so sending the same file twice changes
 * nothing. Maths KaTeX cannot render keeps the question a draft, with the
 * reasons in the answer.
 */

type Outcome = 'created' | 'updated' | 'unchanged' | 'reused';
type Status = 'draft' | 'review' | 'verified' | 'retired';

interface Prepared {
  item: QuestionImportItem;
  id: string;
  hash: string;
  columns: {
    subject: string;
    chapter_id: string | null;
    topic: string | null;
    class_level: string | null;
    question_type: QuestionImportItem['type'];
    stem: string;
    options: string;
    answer: string | null;
    explanation: string | null;
    images: string;
    difficulty: 'easy' | 'medium' | 'hard' | null;
    match_columns: string | null;
    visual_type: string | null;
    time_to_solve: number | null;
    status: Status;
  };
  tags: string[];
  renderErrors: string[];
  notes: string[];
}

/** Columns compared to decide whether a re-import changed a question. */
const COMPARED = [
  'subject',
  'chapter_id',
  'topic',
  'class_level',
  'question_type',
  'stem',
  'options',
  'answer',
  'explanation',
  'images',
  'difficulty',
  'match_columns',
  'visual_type',
  'time_to_solve',
  'status',
] as const;

async function prepare(
  item: QuestionImportItem,
  chapters: Map<string, string>,
  examName: string,
): Promise<Prepared> {
  const stem = normalizeQuestionText(item.stem);
  const options = toStoredOptions(item.options);
  const explanation = item.explanation ? normalizeQuestionText(item.explanation) : null;
  const renderErrors = [
    ...mathErrors(stem).map((e) => `stem: ${e}`),
    ...options.flatMap((o) => mathErrors(o.text).map((e) => `option ${o.label}: ${e}`)),
    ...(explanation ? mathErrors(explanation).map((e) => `explanation: ${e}`) : []),
  ];
  const notes: string[] = [];
  let chapterId: string | null = null;
  if (item.chapter) {
    chapterId = chapters.get(item.chapter.toLowerCase()) ?? null;
    if (!chapterId) notes.push(`Chapter "${item.chapter}" is not in the ${examName} syllabus.`);
  }
  if (!item.answer) notes.push('No answer yet.');
  const status: Status = renderErrors.length === 0 && notes.length === 0 ? 'verified' : 'draft';
  return {
    item,
    id: crypto.randomUUID(),
    hash: await contentHash(
      stem,
      options.map((o) => o.text),
    ),
    columns: {
      subject: normalizeSubject(item.subject),
      chapter_id: chapterId,
      topic: item.topic || (chapterId ? null : item.chapter || null),
      class_level: item.classLevel?.replace(/^class\s*/i, '') || null,
      question_type: item.type,
      stem,
      options: JSON.stringify(options),
      answer: item.answer ? JSON.stringify(item.answer) : null,
      explanation,
      images: JSON.stringify(item.images),
      difficulty: item.difficulty ?? null,
      match_columns: item.matchColumns ? JSON.stringify(item.matchColumns) : null,
      visual_type: item.visualType ?? (item.images.length > 0 ? 'figure' : null),
      time_to_solve: item.timeToSolve ?? null,
      status,
    },
    tags: [...new Set(item.tags)].sort(),
    renderErrors,
    notes,
  };
}

const tagKey = (tags: readonly string[]) => [...tags].sort().join('\n');

export async function importQuestions(main: TenantDb, body: QuestionImportBody, userId: string) {
  const db = storeFor(main, body.exam);
  const slugs = [...new Set([body.exam, ...body.alsoExams])];
  const exams = await db.query
    .selectFrom('exams')
    .select(['id', 'slug', 'name', 'kb_id'])
    .where('slug', 'in', slugs)
    .execute();
  const exam = exams.find((e) => e.slug === body.exam);
  const missing = slugs.filter((s) => !exams.some((e) => e.slug === s));
  if (!exam || missing.length > 0) {
    throw new ApiError(404, 'exam_not_found', `No exam called "${missing[0] ?? body.exam}".`);
  }
  const source = body.source ?? (body.paper ? 'pyq' : 'import');
  // A paper's questions are readable by anyone (decision 0028), so only PYQs
  // go in a paper; licensed content (KiwiTeach's, AI) never does.
  if (body.paper && source !== 'pyq') {
    throw new ApiError(
      400,
      'invalid_input',
      'Only past-year questions (source "pyq") go in a paper.',
      {
        details: { source: ['Leave out the paper, or use source "pyq".'] },
      },
    );
  }
  const chapters = body.questions.some((q) => q.chapter)
    ? await syllabusChapters(db, exam.kb_id)
    : new Map<string, string>();
  const prepared = await Promise.all(body.questions.map((q) => prepare(q, chapters, exam.name)));

  let paperId: string | null = null;
  const atNumber = new Map<number, string>();
  if (body.paper) {
    const p = body.paper;
    paperId = await findOrCreatePaper(
      db,
      { examId: exam.id, year: p.year, session: p.session, paperCode: p.paperCode },
      p.status,
    );
    await db.query
      .updateTable('exam_papers')
      .set({
        exam_date: p.examDate ?? null,
        language: p.language,
        duration_minutes: p.durationMinutes ?? null,
        total_marks: p.totalMarks ?? null,
        marking_scheme: p.markingScheme ? JSON.stringify(p.markingScheme) : null,
        source_note: p.sourceNote ?? null,
        status: p.status,
        updated_at: unixNow(),
      })
      .where('id', '=', paperId)
      .execute();
    const placed = await db.query
      .selectFrom('paper_questions')
      .select(['question_number', 'question_id'])
      .where('paper_id', '=', paperId)
      .execute();
    for (const r of placed) atNumber.set(r.question_number, r.question_id);
  }

  // This exam's questions with the same text and options (index (exam_id, content_hash)).
  const sameText = new Map<string, { id: string; status: Status }>();
  const hashes = [...new Set(prepared.map((p) => p.hash))];
  const dupRows = await inChunks(hashes, (part) =>
    db.query
      .selectFrom('questions')
      .select(['id', 'content_hash', 'status'])
      .where('exam_id', '=', exam.id)
      .where('content_hash', 'in', part)
      .orderBy('created_at')
      .execute(),
  );
  for (const r of dupRows) {
    if (r.content_hash && !sameText.has(r.content_hash)) {
      sameText.set(r.content_hash, { id: r.id, status: r.status });
    }
  }

  const existingIds = [...new Set(atNumber.values())];
  const existing = new Map(
    (
      await inChunks(existingIds, (part) =>
        db.query
          .selectFrom('questions')
          .select(['id', ...COMPARED])
          .where('id', 'in', part)
          .execute(),
      )
    ).map((r) => [r.id, r]),
  );
  const tagsOf = new Map<string, string[]>();
  for (const r of await inChunks(existingIds, (part) =>
    db.query
      .selectFrom('question_tags')
      .select(['question_id', 'tag'])
      .where('question_id', 'in', part)
      .execute(),
  )) {
    tagsOf.set(r.question_id, [...(tagsOf.get(r.question_id) ?? []), r.tag]);
  }
  const tagWrites = (id: string, tags: readonly string[], replace: boolean) => [
    ...(replace ? [db.query.deleteFrom('question_tags').where('question_id', '=', id)] : []),
    ...tags.map((tag) =>
      db.query
        .insertInto('question_tags')
        .values({ question_id: id, tag })
        .onConflict((oc) => oc.doNothing()),
    ),
  ];

  const now = unixNow();
  const writes: Compilable<unknown>[] = [];
  const changed: string[] = [];
  const seenInFile = new Map<string, { id: string; status: Status }>();
  const results = prepared.map((p) => {
    const number = p.item.number ?? null;
    const current = number === null ? undefined : existing.get(atNumber.get(number) ?? '');
    let outcome: Outcome;
    let id: string;
    let status = p.columns.status;
    const found = sameText.get(p.hash) ?? seenInFile.get(p.hash) ?? null;
    const dup = found?.id ?? null;
    if (current) {
      id = current.id;
      const sameTags = tagKey(tagsOf.get(id) ?? []) === tagKey(p.tags);
      const same = sameTags && COMPARED.every((k) => current[k] === p.columns[k]);
      outcome = same ? 'unchanged' : 'updated';
      if (!sameTags) writes.push(...tagWrites(id, p.tags, true));
      if (!same) {
        writes.push(
          db.query
            .updateTable('questions')
            .set({ ...p.columns, content_hash: p.hash, updated_at: now })
            .where('id', '=', id),
        );
        changed.push(id);
      }
    } else if (found) {
      // The same question is already stored (a re-exam, another set): link it.
      id = found.id;
      outcome = 'reused';
      status = found.status;
    } else {
      id = p.id;
      outcome = 'created';
      writes.push(
        db.query.insertInto('questions').values({
          ...p.columns,
          id,
          exam_id: exam.id,
          source,
          content_hash: p.hash,
          meta: JSON.stringify({ stem_hash: stemHash(p.columns.stem) }),
          created_by: userId,
          created_at: now,
          updated_at: now,
        }),
        ...tagWrites(id, p.tags, false),
      );
    }
    if (!seenInFile.has(p.hash)) seenInFile.set(p.hash, { id, status });
    if (paperId !== null && number !== null) {
      writes.push(
        db.query
          .insertInto('paper_questions')
          .values({
            paper_id: paperId,
            question_number: number,
            section: p.item.section ?? null,
            question_id: id,
            marks: p.item.marks ?? null,
            negative_marks: p.item.negativeMarks ?? null,
          })
          .onConflict((oc) =>
            oc.columns(['paper_id', 'question_number']).doUpdateSet((eb) => ({
              question_id: eb.ref('excluded.question_id'),
              section: eb.ref('excluded.section'),
              marks: eb.ref('excluded.marks'),
              negative_marks: eb.ref('excluded.negative_marks'),
            })),
          ),
      );
    }
    for (const e of exams) {
      writes.push(
        db.query
          .insertInto('question_exams')
          .values({ question_id: id, exam_id: e.id })
          .onConflict((oc) => oc.doNothing()),
      );
    }
    return {
      number,
      id,
      outcome,
      status,
      duplicateOf: dup !== null && dup !== id ? dup : null,
      renderErrors: p.renderErrors,
      notes: p.notes,
    };
  });
  for (const part of chunk(writes, 50)) await db.batch(part);
  // Changed questions are embedded again by the background backfill.
  if (changed.length > 0) {
    for (const part of chunk(changed, 80)) {
      await db.batch([forgetEmbeddings(db, 'pyq', part), forgetEmbeddings(db, 'bank', part)]);
    }
  }
  const count = (o: Outcome) => results.filter((r) => r.outcome === o).length;
  return {
    paperId,
    counts: {
      created: count('created'),
      updated: count('updated'),
      unchanged: count('unchanged'),
      reused: count('reused'),
      drafts: results.filter((r) => r.status === 'draft').length,
    },
    questions: results,
  };
}
