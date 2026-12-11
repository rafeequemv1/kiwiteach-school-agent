import { constraintOf, type TenantDb } from '@kiwiteach/db';
import type { ChatEvent } from '@kiwiteach/shared';
import type { Context } from 'hono';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { inSchool } from '../lib/tenant';
import { errorFields, log } from '../log';
import { limit, tooMany } from '../middleware/rate-limit';
import { reserveSpend, settleSpend } from './budget';
import { loadChapter, loadChat, loadPersonal, toSummary } from './chat-db';
import { pickPassages } from './grounding';
import {
  type ChatModel,
  chatModel,
  costMicros,
  estimateTokens,
  type Turn,
  type Usage,
} from './model';
import { buildTurns, type Format, HISTORY_TURNS, PROMPT_VERSION, titleFrom } from './prompt';

/** Longest answer, in tokens; also what each question reserves from the budget. */
const MAX_ANSWER_TOKENS = 2000;
/** Questions one teacher may ask in a day, across all their schools. */
export const DAILY_QUESTIONS = 150;
/** An answer still streaming after this long is cut off and kept as it is. */
const ANSWER_DEADLINE_MS = 90_000;
const MAX_ANSWER_CHARS = 30_000;

interface Prepared {
  db: TenantDb;
  turns: Turn[];
  month: string;
  estimate: number;
  event: Extract<ChatEvent, { type: 'chat' }>;
}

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
    format,
  }: {
    question: string;
    chapterId?: string | null | undefined;
    skillId?: string | null | undefined;
    format?: Format | undefined;
  },
): Promise<Response> {
  const userId = c.var.user.id;
  if (!(await limit(c.env.AI_LIMITER, `ai:${userId}`))) tooMany(c);
  const model = chatModel(c.env, c.var.user.demoExpiresAt !== null);

  const prepared = await inSchool(c, schoolId, 'ai.use', async (db): Promise<Prepared> => {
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
    const personal = await loadPersonal(db, userId, skillRef);
    if (skillRef && !personal.skill) {
      throw new ApiError(404, 'skill_not_found', 'That skill no longer exists.');
    }
    const history = chat
      ? await db.query
          .selectFrom('ai_messages')
          .select(['role', 'content'])
          .where('user_id', '=', userId)
          .where('chat_id', '=', chatId)
          .orderBy('id', 'desc')
          .limit(HISTORY_TURNS)
          .execute()
      : [];
    const turns = buildTurns(
      history.reverse(),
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
    );

    const estimate = costMicros(model.id, {
      inputTokens: estimateTokens(turns.map((t) => t.content).join('')),
      outputTokens: MAX_ANSWER_TOKENS,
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
        db.query
          .insertInto('ai_messages')
          .values({ chat_id: chatId, user_id: userId, role: 'user', content: question }),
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
      event: { type: 'chat', chat: summary, chapterName: chapter?.name ?? null },
    };
  });

  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
  const work = answer(prepared, model, writable, {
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

async function answer(
  { db, turns, month, estimate, event }: Prepared,
  model: ChatModel,
  writable: WritableStream<Uint8Array>,
  ids: { schoolId: string; userId: string; chatId: string; requestId: string },
): Promise<void> {
  const writer = writable.getWriter();
  const encoder = new TextEncoder();
  let gone = false;
  const send = async (e: ChatEvent) => {
    if (gone) return;
    try {
      await writer.write(encoder.encode(`${JSON.stringify(e)}\n`));
    } catch {
      gone = true; // The teacher stopped the answer or left.
    }
  };

  await send(event);
  let text = '';
  let usage: Usage | null = null;
  let stopped = false;
  let failed = false;
  const deadline = Date.now() + ANSWER_DEADLINE_MS;
  try {
    const stream = model.stream(turns, MAX_ANSWER_TOKENS);
    for (;;) {
      const next = await stream.next();
      if (next.done) {
        usage = next.value;
        break;
      }
      text += next.value;
      await send({ type: 'delta', text: next.value });
      if (gone || Date.now() > deadline || text.length > MAX_ANSWER_CHARS) {
        stopped = true;
        await stream.return(null);
        break;
      }
    }
  } catch (err) {
    failed = true;
    stopped = true;
    log('error', 'ai chat model failed', {
      ...errorFields(err),
      model: model.id,
      requestId: ids.requestId,
    });
  }

  // Three independent steps: whatever fails, the reservation is still settled
  // and the usage still booked.
  const used = usage ?? {
    inputTokens: estimateTokens(turns.map((t) => t.content).join('')),
    outputTokens: estimateTokens(text),
  };
  const cost = failed && !text ? 0 : costMicros(model.id, used);
  let messageId = 0;
  try {
    if (text) {
      const row = await db.query
        .insertInto('ai_messages')
        .values({
          chat_id: ids.chatId,
          user_id: ids.userId,
          role: 'assistant',
          content: text.slice(0, MAX_ANSWER_CHARS),
          model: model.id,
          stopped: stopped ? 1 : 0,
        })
        .returning('id')
        .executeTakeFirstOrThrow();
      messageId = row.id;
    }
  } catch (err) {
    log('error', 'ai chat could not save the answer', {
      ...errorFields(err),
      requestId: ids.requestId,
    });
  }
  await settleSpend(db, month, estimate, cost, ids.requestId);
  try {
    await db.query
      .insertInto('ai_usage')
      .values({
        school_id: ids.schoolId,
        user_id: ids.userId,
        task: 'chat',
        model: model.id,
        prompt_version: PROMPT_VERSION,
        input_tokens: used.inputTokens,
        output_tokens: used.outputTokens,
        cost_micros: cost,
        request_id: ids.requestId,
      })
      .execute();
  } catch (err) {
    log('error', 'ai chat could not book its usage', {
      ...errorFields(err),
      requestId: ids.requestId,
    });
  }

  if (failed && !text) {
    await send({
      type: 'error',
      code: 'ai_unavailable',
      message: 'The assistant could not answer just now. Please try again.',
    });
  } else {
    await send({ type: 'done', messageId, stopped });
  }
  try {
    await writer.close();
  } catch {
    // Already closed by the client.
  }
}
