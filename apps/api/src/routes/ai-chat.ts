import {
  AI_CHAT_ASK_PATH,
  ApproveBody,
  AskBody,
  ChatParams,
  ChatPatch,
  routes,
  SchoolParams,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import { ask } from '../ai/ask';
import { CHAT_COLUMNS, loadChapter, loadChat, readMeta, toSummary } from '../ai/chat-db';
import { modelFor } from '../ai/model-choice';
import { MODELS } from '../ai/models';
import { runApproval } from '../ai/tools';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { inSchool } from '../lib/tenant';
import { validate } from '../lib/validate';

/**
 * The teacher AI chat. Chats belong to one teacher in one school: the school's
 * AI budget pays for them, but nobody else in the school can read them.
 */

const MAX_CHATS = 100;
const MAX_MESSAGES = 200;

const notFound = () => new ApiError(404, 'chat_not_found', 'That chat no longer exists.');

export const aiChatRoutes = new Hono<AppEnv>()
  .get(routes.chats.path, validate('param', SchoolParams), async (c) => {
    const { schoolId } = c.req.valid('param');
    const rows = await inSchool(c, schoolId, 'ai.use', (db) =>
      db.query
        .selectFrom('ai_chats')
        .select(CHAT_COLUMNS)
        .where('user_id', '=', c.var.user.id)
        .where('school_id', '=', schoolId)
        .orderBy('pinned', 'desc')
        .orderBy('updated_at', 'desc')
        .limit(MAX_CHATS)
        .execute(),
    );
    const model = await modelFor(c, 'agent');
    return c.json({ chats: rows.map(toSummary), model: MODELS[model]?.name ?? model });
  })
  .get(routes.chat.path, validate('param', ChatParams), async (c) => {
    const { schoolId, chatId } = c.req.valid('param');
    const userId = c.var.user.id;
    const result = await inSchool(c, schoolId, 'ai.use', async (db) => {
      const chat = await loadChat(db, userId, schoolId, chatId);
      if (!chat) throw notFound();
      const chapter = chat.chapter_id ? await loadChapter(db, schoolId, chat.chapter_id) : null;
      const messages = await db.query
        .selectFrom('ai_messages')
        .select(['id', 'role', 'content', 'stopped', 'created_at', 'meta'])
        .where('user_id', '=', userId)
        .where('chat_id', '=', chatId)
        .orderBy('id', 'desc')
        .limit(MAX_MESSAGES)
        .execute();
      const approved = await db.query
        .selectFrom('ai_tool_approvals')
        .select(['key', 'result'])
        .where('user_id', '=', userId)
        .where('chat_id', '=', chatId)
        .limit(200)
        .execute();
      return { chat, chapterName: chapter?.name ?? null, messages: messages.reverse(), approved };
    });
    return c.json(
      routes.chat.response.parse({
        chat: { ...toSummary(result.chat), chapterName: result.chapterName },
        messages: result.messages.map((m) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          stopped: m.stopped === 1,
          createdAt: m.created_at,
          meta: readMeta(m.meta),
        })),
        approved: result.approved.map((a) => ({
          key: a.key,
          result: a.result ? JSON.parse(a.result) : null,
        })),
      }),
    );
  })
  .patch(
    routes.updateChat.path,
    validate('param', ChatParams),
    validate('json', ChatPatch),
    async (c) => {
      const { schoolId, chatId } = c.req.valid('param');
      const { title, pinned } = c.req.valid('json');
      const updated = await inSchool(c, schoolId, 'ai.use', (db) =>
        db.query
          .updateTable('ai_chats')
          .set({
            ...(title !== undefined && { title }),
            ...(pinned !== undefined && { pinned: pinned ? 1 : 0 }),
          })
          .where('user_id', '=', c.var.user.id)
          .where('school_id', '=', schoolId)
          .where('id', '=', chatId)
          .executeTakeFirst(),
      );
      if (updated.numUpdatedRows === 0n) throw notFound();
      return c.json({ ok: true as const });
    },
  )
  .delete(routes.deleteChat.path, validate('param', ChatParams), async (c) => {
    const { schoolId, chatId } = c.req.valid('param');
    const deleted = await inSchool(c, schoolId, 'ai.use', (db) =>
      db.query
        .deleteFrom('ai_chats')
        .where('user_id', '=', c.var.user.id)
        .where('school_id', '=', schoolId)
        .where('id', '=', chatId)
        .executeTakeFirst(),
    );
    if (deleted.numDeletedRows === 0n) throw notFound();
    return c.json({ ok: true as const });
  })
  .post(AI_CHAT_ASK_PATH, validate('param', ChatParams), validate('json', AskBody), (c) =>
    ask(c, c.req.valid('param'), c.req.valid('json')),
  )
  .post(
    routes.approveTool.path,
    validate('param', ChatParams),
    validate('json', ApproveBody),
    async (c) => {
      const { schoolId, chatId } = c.req.valid('param');
      const result = await runApproval(c, schoolId, chatId, c.req.valid('json').token);
      return c.json(routes.approveTool.response.parse({ result }));
    },
  );
