import type { Generated } from 'kysely';

/**
 * Personal access tokens for KiwiTeach's MCP server (migration 0087) and
 * business owners (migration 0088). Times are Unix seconds.
 */

export interface PersonalAccessTokensTable {
  id: string;
  user_id: string;
  school_id: string;
  name: string;
  /** SHA-256 of the token, hex; the token itself is never stored. */
  token_hash: string;
  prefix: string;
  created_at: Generated<number>;
  last_used_at: number | null;
  expires_at: number | null;
  revoked_at: number | null;
}

export interface BusinessOwnersTable {
  business_id: string;
  user_id: string;
  created_by: string | null;
  created_at: Generated<number>;
}

export interface AccessDB {
  personal_access_tokens: PersonalAccessTokensTable;
  business_owners: BusinessOwnersTable;
}

export const ACCESS_COLUMNS = {
  personal_access_tokens: [
    'id',
    'user_id',
    'school_id',
    'name',
    'token_hash',
    'prefix',
    'created_at',
    'last_used_at',
    'expires_at',
    'revoked_at',
  ],
  business_owners: ['business_id', 'user_id', 'created_by', 'created_at'],
} as const;
