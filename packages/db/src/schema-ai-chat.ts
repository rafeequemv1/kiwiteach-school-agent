import type { Generated } from 'kysely';

/** The teacher AI chat (migration 0010), its skills and memory (0013). */

export interface AiChatsTable {
  id: string;
  school_id: string;
  user_id: string;
  title: string;
  chapter_id: string | null;
  pinned: Generated<number>;
  skill_id: Generated<string | null>;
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

export interface AiSkillsTable {
  id: string;
  user_id: string;
  name: string;
  instructions: string;
  created_at: Generated<number>;
  updated_at: Generated<number>;
}

export interface AiMemoriesTable {
  id: Generated<number>;
  user_id: string;
  content: string;
  created_at: Generated<number>;
}

export interface AiChatDB {
  ai_chats: AiChatsTable;
  ai_messages: AiMessagesTable;
  ai_skills: AiSkillsTable;
  ai_memories: AiMemoriesTable;
}

export const AI_CHAT_COLUMNS = {
  ai_chats: [
    'id',
    'school_id',
    'user_id',
    'title',
    'chapter_id',
    'pinned',
    'skill_id',
    'created_at',
    'updated_at',
  ],
  ai_messages: ['id', 'chat_id', 'user_id', 'role', 'content', 'model', 'stopped', 'created_at'],
  ai_skills: ['id', 'user_id', 'name', 'instructions', 'created_at', 'updated_at'],
  ai_memories: ['id', 'user_id', 'content', 'created_at'],
} as const;
