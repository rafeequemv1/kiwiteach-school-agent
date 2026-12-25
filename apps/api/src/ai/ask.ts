import { constraintOf } from '@kiwiteach/db';
import { mcqAsk } from '@kiwiteach/shared';
import type { Context } from 'hono';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { withSlideFigures } from '../forge/figures';
import { inSchool, permissionsOf } from '../lib/tenant';
import { limit, tooMany } from '../middleware/rate-limit';
import { stepEstimate } from './agent-loop';
import { answer, MAX_ANSWER_TOKENS, type Prepared } from './answer';
import { earlierFiles, withFiles } from './ask-files';
import { loadAttachments } from './attachments';
import { reserveSpend, settleSpend } from './budget';
import { contextPrompt, loadChatContext } from './chat-context';
import { loadChapter, loadChat, loadPersonal, readMeta, toSummary } from './chat-db';
import { pickPassages } from './grounding';
import { istNow, skillKind, usesTools } from './intent';
import { chatModel, costMicros, estimateTokens } from './model';
import { modelFor } from './model-choice';
import { outputCap } from './models';
import { buildTurns, type Format, HISTORY_TURNS, PROMPT_VERSION, titleFrom } from './prompt';
import { toolSpecsFor } from './tools';
import { loadMcpOffer } from './tools/mcp-call';

/** Questions one teacher may ask in a day, across all their schools. */
export const DAILY_QUESTIONS = 150;

/**
 * Answers a question in a chat, streaming NDJSON ChatEvents. Everything that
 * can be refused (permission, limits, budget, a bad chat or chapter) is
 * checked before the stream starts, so those come back as ordinary JSON
 * errors. Once streaming, the answer is saved and the spend settled even if
 * the teacher stops it or leaves.
 */
export async function ask(
  c: Context<AppEnv>,
  { schoolId, chatId }: { schoolId: string; chatId: string },
  {
    question,
    chapterId,
    skillId,
    skillOnce,
    format,
    attachmentIds = [],
    freshOnly = false,
  }: {
    question: string;
    attachmentIds?: string[] | undefined;
    chapterId?: string | null | undefined;
    skillId?: string | null | undefined;
    skillOnce?: string | undefined;
    format?: Format | undefined;
    freshOnly?: boolean | undefined;
  },
): Promise<Response> {
  const userId = c.var.user.id;
  if (!(await limit(c.env.AI_LIMITER, `ai:${userId}`))) tooMany(c);
  const demo = c.var.user.demoExpiresAt !== null;
  const [chatModelId, agentId, assistId] = await Promise.all([
    modelFor(c, 'chat'),
    modelFor(c, 'agent'),
    modelFor(c, 'assist'),
  ]);
  // Teaching answers stream from the chat model; the tool loop runs on the agent model.
  const chatOnly = chatModel(c.env, demo, chatModelId);
  const agentModel = chatModel(c.env, demo, agentId);
  const summaryModel = chatModel(c.env, demo, assistId);
  let model = chatOnly;

  const prepared = await inSchool(c, schoolId, 'ai.use', async (db, role): Promise<Prepared> => {
    // Counted in ai_usage, which deleting a chat does not erase. An answer is
    // booked when it finishes, so a few still streaming are not counted yet;
    // AI_LIMITER keeps that to a handful.
    const since = Math.floor(Date.now() / 1000) - 86_400;
    const asked = await db.query
      .selectFrom('ai_usage')
      .select((eb) => eb.fn.countAll<number>().as('n'))
      .where('user_id', '=', userId)
      .where('task', '=', 'chat')
      .where('created_at', '>=', since)
      .executeTakeFirstOrThrow();
    if (asked.n >= DAILY_QUESTIONS) {
      throw new ApiError(
        429,
        'ai_daily_limit',
        'You have asked a lot today. Please try again tomorrow.',
      );
    }

    const chat = await loadChat(db, userId, schoolId, chatId);
    const chapterRef = chat ? chat.chapter_id : (chapterId ?? null);
    const chapter = chapterRef ? await loadChapter(db, schoolId, chapterRef) : undefined;
    if (!chat && chapterRef && !chapter) {
      throw new ApiError(404, 'chapter_not_found', 'That chapter is not in your question bank.');
    }
    const skillRef = skillId !== undefined ? skillId : (chat?.skill_id ?? null);
    // A skill matched from the question applies to this answer only; the chat keeps its own.
    const skillUsed = skillOnce ?? skillRef;
    const personal = await loadPersonal(db, userId, skillUsed);
    if (skillUsed && !personal.skill) {
      throw new ApiError(404, 'skill_not_found', 'That skill no longer exists.');
    }
    // An installed skill that asks for a drawn output answers in that format.
    // The app already chose the format from the question's words (routeFormat);
    // on a plain answer, MCQs or a paper of no named kind go to the agent
    // unless the skill makes another kind.
    const plain = format === 'answer' || !format;
    const mcqAsked = plain ? mcqAsk(question) : null;
    const own = plain && personal.skill ? skillKind(personal.skill) : null;
    const kind =
      mcqAsked === 'strong' || (mcqAsked === 'weak' && (own === null || own === 'mcq'))
        ? 'mcq'
        : own;
    if (kind && kind !== 'mcq') format = kind;
    const files = await loadAttachments(db, userId, schoolId, attachmentIds);
    if (files.length !== new Set(attachmentIds).size) {
      throw new ApiError(404, 'file_not_found', 'That file no longer exists.');
    }
    const history = chat
      ? await db.query
          .selectFrom('ai_messages')
          .select(['role', 'content', 'meta'])
          .where('user_id', '=', userId)
          .where('chat_id', '=', chatId)
          .orderBy('id', 'desc')
          .limit(HISTORY_TURNS)
          .execute()
      : [];
    const previous = history.find((m) => m.role === 'user');
    const lastAnswer = history.find((m) => m.role === 'assistant');
    const mcp = format === 'answer' || !format ? await loadMcpOffer(db, userId, schoolId) : null;
    const context = chat
      ? await loadChatContext(
          db,
          { userId, schoolId, chatId },
          (readMeta(lastAnswer?.meta ?? null)?.approvals ?? []).map((a) => a.key),
        )
      : { recent: null, mcp: [] };
    const agent =
      kind === 'mcq' ||
      usesTools(question, format, previous?.content, mcp?.words, {
        afterAgent: lastAnswer?.meta != null,
        recent: context.recent !== null || context.mcp.length > 0,
      });
    if (agent) model = agentModel;
    const kept = chat
      ? await db.query
          .selectFrom('ai_chats')
          .select('summary')
          .where('user_id', '=', userId)
          .where('id', '=', chatId)
          .executeTakeFirst()
      : undefined;
    const turns = buildTurns(
      history.reverse().map((m) => ({ role: m.role, content: m.content })),
      question,
      chapter
        ? {
            name: chapter.name,
            subject: chapter.subject_name,
            passages: chapter.raw_text ? pickPassages(chapter.raw_text, question) : [],
          }
        : null,
      personal,
      format,
      {
        summary: kept?.summary ?? null,
        agentNow: agent ? istNow() : null,
        context: contextPrompt(context, agent),
      },
    );

    withFiles(turns, files, earlierFiles([...history].reverse(), files));
    if (format === 'slides' && chapter) await withSlideFigures(turns, db, schoolId, chapter.id);

    // Only the tools this teacher may run (their role plus any custom role grants).
    const specs = toolSpecsFor(await permissionsOf(c, role));
    const estimate = agent
      ? stepEstimate(model.id, turns, mcp?.specs.length ? [...specs, ...mcp.specs] : specs)
      : costMicros(model.id, {
          inputTokens: estimateTokens(turns.map((t) => t.content).join('')),
          outputTokens: outputCap(model.id, MAX_ANSWER_TOKENS),
        });
    const month = await reserveSpend(c, db, estimate);

    const now = Math.floor(Date.now() / 1000);
    const title = chat?.title ?? titleFrom(question);
    try {
      await db.batch([
        chat
          ? db.query
              .updateTable('ai_chats')
              .set({ updated_at: now, skill_id: skillRef })
              .where('user_id', '=', userId)
              .where('id', '=', chatId)
          : db.query.insertInto('ai_chats').values({
              id: chatId,
              school_id: schoolId,
              user_id: userId,
              title,
              chapter_id: chapter?.id ?? null,
              skill_id: skillRef,
            }),
        db.query.insertInto('ai_messages').values({
          chat_id: chatId,
          user_id: userId,
          role: 'user',
          content: question,
          meta:
            files.length > 0
              ? JSON.stringify({
                  steps: [],
                  approvals: [],
                  charts: [],
                  files: files.map((f) => ({ id: f.id, name: f.file_name })),
                })
              : null,
        }),
      ]);
    } catch (err) {
      await settleSpend(db, month, estimate, 0, c.var.requestId);
      // The id is someone else's chat (or one in another school).
      if (constraintOf(err)?.kind === 'unique') {
        throw new ApiError(404, 'chat_not_found', 'That chat no longer exists.');
      }
      throw err;
    }
    const summary = chat
      ? { ...toSummary(chat), skillId: skillRef, updatedAt: now }
      : {
          id: chatId,
          title,
          chapterId: chapter?.id ?? null,
          pinned: false,
          skillId: skillRef,
          updatedAt: now,
        };
    return {
      db,
      turns,
      month,
      estimate,
      agent,
      ...(mcp?.specs.length && { mcp }),
      specs,
      freshOnly,
      promptVersion: PROMPT_VERSION,
      summaryModel,
      event: { type: 'chat', chat: summary, chapterName: chapter?.name ?? null },
    };
  });

  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
  const work = answer(c, prepared, model, writable, {
    schoolId,
    userId,
    chatId,
    requestId: c.var.requestId,
  });
  c.executionCtx.waitUntil(work);
  return new Response(readable, {
    headers: {
      'content-type': 'application/x-ndjson; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}
