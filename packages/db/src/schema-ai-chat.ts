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
  /** Rolling summary of the older messages (migration 0016). */
  summary: Generated<string | null>;
  summary_upto: Generated<number | null>;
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
  /** Tool steps and approval cards, JSON (migration 0016). */
  meta: Generated<string | null>;
}

/** Approved agent actions, one per chat turn and arguments (migration 0016). */
export interface AiToolApprovalsTable {
  key: string;
  chat_id: string;
  school_id: string;
  user_id: string;
  /** A write tool (WRITE_TOOLS in @kiwiteach/shared; the check is in migration 0082). */
  tool:
    | 'create_class_test'
    | 'publish_online_exam'
    | 'schedule_class_test'
    | 'mcp_call'
    | 'unschedule_class_test'
    | 'edit_class_test'
    | 'delete_class_test'
    | 'reschedule_online_exam'
    | 'cancel_online_exam'
    | 'set_exam_results'
    | 'create_class'
    | 'add_students'
    | 'report_question'
    | 'save_questions_as_test'
    | 'create_test_folder'
    | 'move_tests_to_folder'
    | 'duplicate_class_test'
    | 'set_test_status'
    | 'assign_test_classes'
    | 'reorder_test_questions'
    | 'remember_note';
  result: string | null;
  created_at: Generated<number>;
}

export interface AiSkillsTable {
  id: string;
  user_id: string;
  name: string;
  instructions: string;
  created_at: Generated<number>;
  updated_at: Generated<number>;
  /** The platform skill this was installed from (migration 0066; that catalog was removed). */
  platform_skill_id: Generated<string | null>;
}

export interface AiMemoriesTable {
  id: Generated<number>;
  user_id: string;
  content: string;
  created_at: Generated<number>;
}

/** AI spend across every school, per month (migration 0014). */
export interface AiPlatformSpendTable {
  month: string;
  spent_micros: Generated<number>;
  reserved_micros: Generated<number>;
  hold: Generated<string | null>;
}

export interface AiChatDB {
  ai_chats: AiChatsTable;
  ai_messages: AiMessagesTable;
  ai_skills: AiSkillsTable;
  ai_memories: AiMemoriesTable;
  ai_platform_spend: AiPlatformSpendTable;
  ai_tool_approvals: AiToolApprovalsTable;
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
    'summary',
    'summary_upto',
  ],
  ai_messages: [
    'id',
    'chat_id',
    'user_id',
    'role',
    'content',
    'model',
    'stopped',
    'created_at',
    'meta',
  ],
  ai_skills: [
    'id',
    'user_id',
    'name',
    'instructions',
    'created_at',
    'updated_at',
    'platform_skill_id',
  ],
  ai_memories: ['id', 'user_id', 'content', 'created_at'],
  ai_platform_spend: ['month', 'spent_micros', 'reserved_micros', 'hold'],
  ai_tool_approvals: ['key', 'chat_id', 'school_id', 'user_id', 'tool', 'result', 'created_at'],
} as const;
