import {
  ChapterNotesParams,
  DraftBulkBody,
  DraftParams,
  DraftsQuery,
  EditDraftBody,
  GenJobParams,
  GenJobsQuery,
  NewGenJobBody,
  NotesBody,
  routes,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { checkPlace } from '../lib/materials';
import { asPlatform } from '../lib/tenant';
import { validate } from '../lib/validate';
import { chapterOf, chapterText, contextWindow } from './context';
import { approveDraft, DRAFT_COLUMNS, generateFor, readDraft, toDraft } from './drafts';
import { readNotes, runModel } from './generate';
import { kick, loadJob, loadJobs } from './jobs';
import { notesSystem, resolvePrompts } from './prompts';

/**
 * AI generation from a chapter's knowledge (decision 0024), for operators:
 * jobs (one chapter, or several as the batch forge), the drafts they write,
 * and AI study notes saved as a study material.
 */

const OPERATOR = ['operator'] as const;
const ok = { ok: true } as const;
const now = () => Math.floor(Date.now() / 1000);

export const knowledgeGenRoutes = new Hono<AppEnv>()
  .post(routes.genJobCreate.path, validate('json', NewGenJobBody), async (c) => {
    const body = c.req.valid('json');
    const chapterIds = [...new Set(body.chapterIds)];
    const job = await asPlatform(c, OPERATOR, async (db) => {
      await checkPlace(db, body.kbId, null);
      const found = await db.query
        .selectFrom('chapters as ch')
        .select('ch.id')
        .where('ch.kb_id', '=', body.kbId)
        .where('ch.id', 'in', chapterIds)
        .execute();
      if (found.length !== chapterIds.length) {
        throw new ApiError(
          404,
          'material_chapter_not_found',
          'That chapter is not in the collection.',
        );
      }
      await resolvePrompts(db, body.promptSetId, body.kbId);
      const id = crypto.randomUUID();
      const planned = body.easy + body.medium + body.hard;
      await db.batch([
        db.query.insertInto('kb_gen_jobs').values({
          id,
          kb_id: body.kbId,
          question_type: body.type,
          easy: body.easy,
          medium: body.medium,
          hard: body.hard,
          topic: body.topic || null,
          prompt_set_id: body.promptSetId,
          created_by: c.var.user.id,
        }),
        db.query.insertInto('kb_gen_items').values(
          chapterIds.map((chapterId, position) => ({
            id: crypto.randomUUID(),
            job_id: id,
            chapter_id: chapterId,
            position,
            planned,
          })),
        ),
      ]);
      await kick(c, db, id);
      return loadJob(db, id);
    });
    return c.json(routes.genJobCreate.response.parse({ job }));
  })

  .get(routes.genJobs.path, validate('query', GenJobsQuery), async (c) => {
    const { kbId } = c.req.valid('query');
    const jobs = await asPlatform(c, OPERATOR, async (db) => {
      const list = await loadJobs(db, { kbId });
      for (const j of list) if (j.status === 'running') await kick(c, db, j.id);
      return list;
    });
    return c.json(routes.genJobs.response.parse({ jobs }));
  })

  .get(routes.genJob.path, validate('param', GenJobParams), async (c) => {
    const { jobId } = c.req.valid('param');
    const job = await asPlatform(c, OPERATOR, async (db) => {
      const found = await loadJob(db, jobId);
      if (found.status === 'running') await kick(c, db, jobId);
      return found;
    });
    return c.json(routes.genJob.response.parse({ job }));
  })

  .post(routes.genJobCancel.path, validate('param', GenJobParams), async (c) => {
    const { jobId } = c.req.valid('param');
    const job = await asPlatform(c, OPERATOR, async (db) => {
      await loadJob(db, jobId);
      await db.batch([
        db.query
          .updateTable('kb_gen_jobs')
          .set({ status: 'cancelled', updated_at: now() })
          .where('id', '=', jobId)
          .where('status', '=', 'running'),
        db.query
          .updateTable('kb_gen_items')
          .set({ status: 'failed', error: 'Cancelled.', updated_at: now() })
          .where('job_id', '=', jobId)
          .where('status', 'in', ['pending', 'running']),
      ]);
      return loadJob(db, jobId);
    });
    return c.json(routes.genJobCancel.response.parse({ job }));
  })

  .get(routes.genDrafts.path, validate('query', DraftsQuery), async (c) => {
    const { kbId, chapterId, jobId } = c.req.valid('query');
    const { rows, total } = await asPlatform(c, OPERATOR, async (db) => {
      let base = db.query.selectFrom('kb_question_drafts as d').where('d.kb_id', '=', kbId);
      if (chapterId) base = base.where('d.chapter_id', '=', chapterId);
      if (jobId) base = base.where('d.job_id', '=', jobId);
      const [rows, count] = await Promise.all([
        base
          .leftJoin('chapters as ch', 'ch.id', 'd.chapter_id')
          .select([...DRAFT_COLUMNS, 'ch.name as chapter_name'])
          .orderBy('d.created_at', 'desc')
          .orderBy('d.id')
          .limit(200)
          .execute(),
        base.select((eb) => eb.fn.countAll<number>().as('n')).executeTakeFirstOrThrow(),
      ]);
      return { rows, total: count.n };
    });
    return c.json(routes.genDrafts.response.parse({ drafts: rows.map(toDraft), total }));
  })

  .patch(
    routes.genDraftEdit.path,
    validate('param', DraftParams),
    validate('json', EditDraftBody),
    async (c) => {
      const { draftId } = c.req.valid('param');
      const b = c.req.valid('json');
      const draft = await asPlatform(c, OPERATOR, async (db) => {
        const was = await readDraft(db, draftId);
        const options = b.options ?? (JSON.parse(was.options) as string[]);
        const answer = b.correctIndex !== undefined ? b.correctIndex : was.correct_index;
        if (answer !== null && answer >= options.length) {
          throw new ApiError(400, 'draft_answer', 'The answer must be one of the options.');
        }
        await db.query
          .updateTable('kb_question_drafts')
          .set({
            ...(b.questionText !== undefined && { question_text: b.questionText }),
            ...(b.options !== undefined && { options: JSON.stringify(b.options) }),
            correct_index: answer,
            ...(b.explanation !== undefined && { explanation: b.explanation || null }),
            ...(b.difficulty !== undefined && { difficulty: b.difficulty }),
            ...(b.topic !== undefined && { topic_tag: b.topic || null }),
            updated_at: now(),
          })
          .where('id', '=', draftId)
          .execute();
        return toDraft(await readDraft(db, draftId));
      });
      return c.json(routes.genDraftEdit.response.parse({ draft }));
    },
  )

  .delete(routes.genDraftDiscard.path, validate('param', DraftParams), async (c) => {
    const { draftId } = c.req.valid('param');
    await asPlatform(c, OPERATOR, async (db) => {
      await readDraft(db, draftId);
      await db.query.deleteFrom('kb_question_drafts').where('id', '=', draftId).execute();
    });
    return c.json(ok);
  })

  .post(routes.genDraftApprove.path, validate('param', DraftParams), async (c) => {
    const { draftId } = c.req.valid('param');
    const questionId = await asPlatform(c, OPERATOR, (db) =>
      approveDraft(db, draftId, c.var.user.id),
    );
    return c.json(routes.genDraftApprove.response.parse({ questionId }));
  })

  .post(routes.genDraftBulk.path, validate('json', DraftBulkBody), async (c) => {
    const { ids, action } = c.req.valid('json');
    const result = await asPlatform(c, OPERATOR, async (db) => {
      const unique = [...new Set(ids)];
      if (action === 'discard') {
        const gone = await db.query
          .deleteFrom('kb_question_drafts')
          .where('id', 'in', unique)
          .returning('id')
          .execute();
        return { approved: 0, discarded: gone.length, skipped: unique.length - gone.length };
      }
      let approved = 0;
      for (const id of unique) {
        try {
          await approveDraft(db, id, c.var.user.id);
          approved++;
        } catch (err) {
          if (!(err instanceof ApiError)) throw err;
        }
      }
      return { approved, discarded: 0, skipped: unique.length - approved };
    });
    return c.json(routes.genDraftBulk.response.parse(result));
  })

  .post(routes.genDraftRegenerate.path, validate('param', DraftParams), async (c) => {
    const { draftId } = c.req.valid('param');
    const draft = await asPlatform(c, OPERATOR, async (db) => {
      const was = await readDraft(db, draftId);
      const prompts = await resolvePrompts(db, was.prompt_set_id, was.kb_id).catch(() =>
        resolvePrompts(db, null, was.kb_id),
      );
      const { questions, model } = await generateFor(c, db, {
        chapterId: was.chapter_id,
        type: was.question_type,
        plan: [was.difficulty],
        topic: was.topic_tag,
        prompts,
        window: Math.floor(Math.random() * 1000),
      });
      const q = questions[0];
      if (!q) throw new ApiError(502, 'ai_unusable', 'No suggestion this time.');
      await db.query
        .updateTable('kb_question_drafts')
        .set({
          question_text: q.questionText,
          options: JSON.stringify(q.options),
          correct_index: q.correctIndex,
          explanation: q.explanation || null,
          topic_tag: q.topic || was.topic_tag,
          model: model.slice(0, 100),
          updated_at: now(),
        })
        .where('id', '=', draftId)
        .execute();
      return toDraft(await readDraft(db, draftId));
    });
    return c.json(routes.genDraftRegenerate.response.parse({ draft }));
  })

  .post(
    routes.genChapterNotes.path,
    validate('param', ChapterNotesParams),
    validate('json', NotesBody),
    async (c) => {
      const { chapterId } = c.req.valid('param');
      const { title, promptSetId } = c.req.valid('json');
      const materialId = await asPlatform(c, OPERATOR, async (db) => {
        const chapter = await chapterOf(db, chapterId);
        const prompts = await resolvePrompts(db, promptSetId, chapter.kb_id);
        const text = await chapterText(c.env, db, chapter);
        if (!text) {
          throw new ApiError(
            400,
            'kb_no_context',
            'Upload a PDF or text file for this chapter before generating.',
          );
        }
        const user = `Subject: ${chapter.subject_name ?? 'unknown'}. Chapter: ${chapter.name}.\n\nChapter text:\n<<<\n${contextWindow(text, 0, 24_000)}\n>>>`;
        const { reply } = await runModel(c, db, notesSystem(prompts.sections), user, 2500);
        const body = readNotes(reply);
        if (!body) throw new ApiError(502, 'ai_unusable', 'No suggestion this time.');
        const id = crypto.randomUUID();
        await db.query
          .insertInto('study_materials')
          .values({
            id,
            kb_id: chapter.kb_id,
            chapter_id: chapter.id,
            kind: 'note',
            title: (title || `${chapter.name}: AI notes`).slice(0, 200),
            description: prompts.setName
              ? `Generated with AI (prompt set: ${prompts.setName}).`.slice(0, 2000)
              : 'Generated with AI from the chapter files.',
            body,
            created_by: c.var.user.id,
          })
          .execute();
        return id;
      });
      return c.json(routes.genChapterNotes.response.parse({ materialId }));
    },
  );
