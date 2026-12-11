import type { Generated } from 'kysely';

/** The teacher AI chat (migration 0010). */

export interface AiChatsTable {
  id: string;
  school_id: string;
  user_id: string;
  title: string;
  chapter_id: string | null;
  pinned: Generated<number>;
  created_at: Generated<number>;
  updated_at: Generated<number>;
}

export interface AiMessagesTable {
  id: Generated<number>;
  chat_id: string;
  user_id: string;
  role: 'user' | 'assistant';
  content: string;
  model: string | null;
  stopped: Generated<number>;
  created_at: Generated<number>;
}

export interface AiChatDB {
  ai_chats: AiChatsTable;
  ai_messages: AiMessagesTable;
}

export const AI_CHAT_COLUMNS = {
  ai_chats: [
    'id',
    'school_id',
    'user_id',
    'title',
    'chapter_id',
    'pinned',
    'created_at',
    'updated_at',
  ],
  ai_messages: ['id', 'chat_id', 'user_id', 'role', 'content', 'model', 'stopped', 'created_at'],
} as const;
