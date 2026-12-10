import type { Generated } from 'kysely';

/**
 * Table types for migrations/0001_foundation.sql, written by hand.
 * test/schema.test.ts compares them with the real database, so they cannot drift.
 * Times are Unix seconds.
 */
export type Role = 'owner' | 'admin' | 'teacher' | 'student';
export type MemberStatus = 'active' | 'invited' | 'suspended';

export interface UsersTable {
  id: string;
  email: string;
  display_name: string | null;
  created_at: Generated<number>;
  updated_at: Generated<number>;
}

export interface UserIdentitiesTable {
  provider: 'google';
  subject: string;
  user_id: string;
  created_at: Generated<number>;
}

export interface EmailCodesTable {
  email: string;
  code_hash: string;
  attempts: Generated<number>;
  expires_at: number;
  created_at: Generated<number>;
  send_day: string;
  sends: Generated<number>;
}

export interface SessionsTable {
  token_hash: string;
  user_id: string;
  created_at: Generated<number>;
  refreshed_at: Generated<number>;
  expires_at: number;
}

export interface SchoolsTable {
  id: string;
  name: string;
  slug: string;
  created_by: string;
  created_at: Generated<number>;
}

export interface MembershipsTable {
  school_id: string;
  user_id: string;
  role: Role;
  status: Generated<MemberStatus>;
  created_at: Generated<number>;
}

export interface AuditLogTable {
  id: Generated<number>;
  school_id: string;
  actor_id: string | null;
  action: string;
  target: string | null;
  meta: string | null;
  request_id: string | null;
  created_at: Generated<number>;
}

export interface AiBudgetsTable {
  school_id: string;
  monthly_limit_micros: Generated<number>;
  updated_at: Generated<number>;
}

export interface AiSpendTable {
  school_id: string;
  month: string;
  spent_micros: Generated<number>;
  reserved_micros: Generated<number>;
}

export interface AiUsageTable {
  id: Generated<number>;
  school_id: string;
  user_id: string | null;
  task: string;
  model: string;
  prompt_version: string | null;
  input_tokens: Generated<number>;
  output_tokens: Generated<number>;
  cost_micros: Generated<number>;
  request_id: string | null;
  created_at: Generated<number>;
}

/** Tables the API reaches through the tenant guard. */
export interface DB {
  users: UsersTable;
  schools: SchoolsTable;
  memberships: MembershipsTable;
  audit_log: AuditLogTable;
  ai_budgets: AiBudgetsTable;
  ai_spend: AiSpendTable;
  ai_usage: AiUsageTable;
}

/** Tables only the sign-in code may touch. */
export interface AuthDB {
  users: UsersTable;
  user_identities: UserIdentitiesTable;
  email_codes: EmailCodesTable;
  sessions: SessionsTable;
}

export type AllTables = DB & AuthDB;

type Columns<T> = Extract<keyof T, string>;

/** Every column of every table, checked both ways against the interfaces above. */
export const TABLE_COLUMNS = {
  users: ['id', 'email', 'display_name', 'created_at', 'updated_at'],
  user_identities: ['provider', 'subject', 'user_id', 'created_at'],
  email_codes: ['email', 'code_hash', 'attempts', 'expires_at', 'created_at', 'send_day', 'sends'],
  sessions: ['token_hash', 'user_id', 'created_at', 'refreshed_at', 'expires_at'],
  schools: ['id', 'name', 'slug', 'created_by', 'created_at'],
  memberships: ['school_id', 'user_id', 'role', 'status', 'created_at'],
  audit_log: [
    'id',
    'school_id',
    'actor_id',
    'action',
    'target',
    'meta',
    'request_id',
    'created_at',
  ],
  ai_budgets: ['school_id', 'monthly_limit_micros', 'updated_at'],
  ai_spend: ['school_id', 'month', 'spent_micros', 'reserved_micros'],
  ai_usage: [
    'id',
    'school_id',
    'user_id',
    'task',
    'model',
    'prompt_version',
    'input_tokens',
    'output_tokens',
    'cost_micros',
    'request_id',
    'created_at',
  ],
} as const satisfies { [T in keyof AllTables]: readonly Columns<AllTables[T]>[] };

type Listed = typeof TABLE_COLUMNS;
type Missing = {
  [T in keyof AllTables]: Exclude<Columns<AllTables[T]>, Listed[T][number]>;
}[keyof AllTables];
// Fails to compile if an interface has a column that TABLE_COLUMNS does not list.
const _noMissingColumns: [Missing] extends [never] ? true : Missing = true;
void _noMissingColumns;
