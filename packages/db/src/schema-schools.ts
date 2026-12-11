import type { Generated } from 'kysely';
import type { Role } from './schema';

/** Schools (migrations 0001, 0011, 0012) and their email invitations. */

export interface SchoolsTable {
  id: string;
  name: string;
  slug: string;
  created_by: string;
  created_at: Generated<number>;
  staff_code: string | null;
  brand_color: string | null;
  logo_key: string | null;
}

export const SCHOOL_COLUMNS = [
  'id',
  'name',
  'slug',
  'created_by',
  'created_at',
  'staff_code',
  'brand_color',
  'logo_key',
] as const;

export interface SchoolInvitesTable {
  school_id: string;
  email: string;
  role: Exclude<Role, 'owner'>;
  invited_by: string | null;
  inviter_name: string | null;
  created_at: Generated<number>;
  expires_at: number;
}

export interface SchoolExtrasDB {
  school_invites: SchoolInvitesTable;
}

export const SCHOOL_EXTRAS_COLUMNS = {
  school_invites: [
    'school_id',
    'email',
    'role',
    'invited_by',
    'inviter_name',
    'created_at',
    'expires_at',
  ],
} as const;
