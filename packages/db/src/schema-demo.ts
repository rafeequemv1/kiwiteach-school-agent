/** Demo mode (migration 0036). Only the sign-in code touches this table. */
export interface DemoStartsTable {
  ip_key: string;
  day: string;
  starts: number;
}

export const DEMO_STARTS_COLUMNS = ['ip_key', 'day', 'starts'] as const;

/** The users table's columns; demo_expires_at came with migration 0036. */
export const USERS_COLUMNS = [
  'id',
  'email',
  'display_name',
  'account_type',
  'created_at',
  'updated_at',
  'demo_expires_at',
] as const;
