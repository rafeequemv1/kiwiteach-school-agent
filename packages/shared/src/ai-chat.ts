import * as z from 'zod';
import { AgentEvents, ApproveBody, ApprovedCard, ApproveResponse, MessageMeta } from './ai-agent';
import { MAX_QUESTION_FILES } from './ai-files';
import { ANSWER_FORMATS } from './ai-formats';
import type { RouteSpec } from './contract';

/**
 * The teacher AI chat. Listing, reading and renaming chats are ordinary JSON
 * routes; asking a question streams the answer as NDJSON (one ChatEvent per
 * line) from AI_CHAT_ASK_PATH, so it is not in the route table.
 */

const Ok = z.object({ ok: z.literal(true) });

/** Longest question a teacher may send. */
export const MAX_QUESTION_CHARS = 8000;

export const ChatSummary = z.object({
  id: z.string(),
  title: z.string(),
  chapterId: z.string().nullable(),
  pinned: z.boolean(),
  /** The skill the chat uses, if any (see ai-skills.ts). */
  skillId: z.string().nullable().default(null),
  updatedAt: z.number(),
});
export type ChatSummary = z.infer<typeof ChatSummary>;

export const ChatMessage = z.object({
  id: z.number(),
  role: z.enum(['user', 'assistant']),
  content: z.string(),
  stopped: z.boolean(),
  createdAt: z.number(),
  /** The answer's tool steps and approval cards (agent answers only). */
  meta: MessageMeta.nullable().default(null),
});
export type ChatMessage = z.infer<typeof ChatMessage>;

export const ChatsResponse = z.object({
  chats: z.array(ChatSummary),
  /** The name of the model that answers now, shown beside the message box. */
  model: z.string(),
});
export const ChatParams = z.object({ schoolId: z.uuid(), chatId: z.uuid() });
export const ChatResponse = z.object({
  chat: ChatSummary.extend({ chapterName: z.string().nullable() }),
  messages: z.array(ChatMessage),
  approved: z.array(ApprovedCard).default([]),
});
export const ChatPatch = z
  .strictObject({
    title: z.string().trim().min(1).max(200).optional(),
    pinned: z.boolean().optional(),
  })
  .refine((b) => b.title !== undefined || b.pinned !== undefined, { message: 'nothing to change' });

export const AI_CHAT_ASK_PATH = '/api/schools/:schoolId/chats/:chatId/ask';

/** A question. The client picks the chat id, so a new chat starts with its first question. */
export const AskBody = z.strictObject({
  question: z.string().trim().min(1).max(MAX_QUESTION_CHARS),
  /** Ground a new chat in this question bank chapter (ignored for an existing chat). */
  chapterId: z.string().min(1).max(64).nullable().optional(),
  /** Use this skill from now on in the chat; null switches the skill off. */
  skillId: z.uuid().nullable().optional(),
  /** A skill the app matched from the question's words: used for this answer only. */
  skillOnce: z.uuid().optional(),
  /**
   * What to make: an ordinary answer, or a block the app draws (slides, a mind
   * map, flash cards, a lesson plan, a descriptive paper), or the calendar
   * (the agent's calendar tools). See ai-formats.ts.
   */
  format: z.enum(ANSWER_FORMATS).optional(),
  /** Only questions the school has not used yet, for papers made in this answer. */
  freshOnly: z.boolean().optional(),
  /** Files uploaded for this question (see ai-files.ts). */
  attachmentIds: z.array(z.uuid()).max(MAX_QUESTION_FILES).optional(),
});
export type AnswerFormat = NonNullable<z.infer<typeof AskBody>['format']>;
export type AskBody = z.input<typeof AskBody>;

/** One line of the answer stream. */
export const ChatEvent = z.discriminatedUnion('type', [
  /** The chat as stored, sent first (new chats get a title from the question). */
  z.object({ type: z.literal('chat'), chat: ChatSummary, chapterName: z.string().nullable() }),
  z.object({ type: z.literal('delta'), text: z.string() }),
  z.object({ type: z.literal('done'), messageId: z.number(), stopped: z.boolean() }),
  z.object({ type: z.literal('error'), code: z.string(), message: z.string() }),
  ...AgentEvents,
]);
export type ChatEvent = z.infer<typeof ChatEvent>;

export const aiChatRoutes = {
  chats: { method: 'GET', path: '/api/schools/:schoolId/chats', response: ChatsResponse },
  chat: { method: 'GET', path: '/api/schools/:schoolId/chats/:chatId', response: ChatResponse },
  updateChat: {
    method: 'PATCH',
    path: '/api/schools/:schoolId/chats/:chatId',
    body: ChatPatch,
    response: Ok,
  },
  deleteChat: { method: 'DELETE', path: '/api/schools/:schoolId/chats/:chatId', response: Ok },
  approveTool: {
    method: 'POST',
    path: '/api/schools/:schoolId/chats/:chatId/approve',
    body: ApproveBody,
    response: ApproveResponse,
  },
} as const satisfies Record<string, RouteSpec>;
