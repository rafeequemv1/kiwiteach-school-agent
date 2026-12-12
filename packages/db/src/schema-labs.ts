import type { Generated } from 'kysely';

/** Admin labs (migrations 0065 and 0066): server errors and platform AI skills. Times are Unix seconds. */

export interface AppErrorsTable {
  id: Generated<number>;
  user_id: string | null;
  status: number;
  code: string;
  method: string;
  route: string;
  request_id: string | null;
  created_at: Generated<number>;
}

export interface PlatformSkillsTable {
  id: string;
  name: string;
  description: Generated<string>;
  instructions: string;
  /** JSON array of chat tool names. */
  tools: Generated<string>;
  status: Generated<'enabled' | 'disabled'>;
  created_by: string | null;
  created_at: Generated<number>;
  updated_at: Generated<number>;
}

export interface LabsDB {
  app_errors: AppErrorsTable;
  platform_skills: PlatformSkillsTable;
}

export const LABS_COLUMNS = {
  app_errors: ['id', 'user_id', 'status', 'code', 'method', 'route', 'request_id', 'created_at'],
  platform_skills: [
    'id',
    'name',
    'description',
    'instructions',
    'tools',
    'status',
    'created_by',
    'created_at',
    'updated_at',
  ],
} as const;
