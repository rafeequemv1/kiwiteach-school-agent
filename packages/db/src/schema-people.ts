import type { Generated } from 'kysely';

/**
 * People & access (migrations 0057 to 0059): suspended accounts, custom roles
 * and their grants, businesses that group schools, and subscription tiers.
 * Times are Unix seconds.
 */

export interface UserSuspensionsTable {
  user_id: string;
  reason: string | null;
  suspended_by: string | null;
  created_at: Generated<number>;
}

export interface CustomRolesTable {
  id: string;
  name: string;
  description: string | null;
  created_by: string | null;
  created_at: Generated<number>;
  updated_at: Generated<number>;
}

export interface CustomRoleGrantsTable {
  role_id: string;
  permission: string;
}

export interface UserCustomRolesTable {
  user_id: string;
  role_id: string;
  assigned_by: string | null;
  created_at: Generated<number>;
}

export interface BusinessesTable {
  id: string;
  name: string;
  created_by: string | null;
  created_at: Generated<number>;
}

export interface SchoolBusinessesTable {
  school_id: string;
  business_id: string;
  created_at: Generated<number>;
}

export interface PlanTiersTable {
  key: string;
  title: string;
  description: Generated<string>;
  pricing: 'free' | 'fixed' | 'custom';
  monthly_paise: number | null;
  yearly_paise: number | null;
  highlight: Generated<number>;
  badge: string | null;
  button_text: Generated<string>;
  /** JSON array of feature names. */
  features: Generated<string>;
  ai_monthly_micros: Generated<number>;
  staff_seats: Generated<number>;
  student_seats: Generated<number>;
  /** JSON object of PlanFlags. */
  flags: Generated<string>;
  product_monthly: string | null;
  product_yearly: string | null;
  active: Generated<number>;
  sort_order: Generated<number>;
  updated_at: Generated<number>;
}

/** Answers to the questions after signing up (migration 0100); no row: not asked yet. */
export interface UserOnboardingTable {
  user_id: string;
  /** JSON arrays of ids (packages/shared/src/onboarding.ts). */
  exams: Generated<string>;
  target_year: number | null;
  classes: Generated<string>;
  subjects: Generated<string>;
  skipped: Generated<number>;
  created_at: Generated<number>;
  updated_at: Generated<number>;
}

/** The sign-in code reads suspensions to refuse a suspended account, and who was asked. */
export interface PeopleAuthDB {
  user_onboarding: UserOnboardingTable;
  user_suspensions: UserSuspensionsTable;
}

/** A test someone took on the site or in the app (migration 0102). */
export interface TestAttemptsTable {
  id: string;
  user_id: string;
  kind: 'pyq' | 'mock' | 'test';
  exam: string;
  test_key: string;
  title: string;
  question_count: number;
  correct_count: number | null;
  wrong_count: number | null;
  score: number | null;
  max_score: number | null;
  duration_seconds: number | null;
  started_at: Generated<number>;
  /** Null while open, or left without submitting. */
  submitted_at: number | null;
}

/** A problem a person flagged on a question (migration 0103). */
export interface QuestionUserFlagsTable {
  id: string;
  question_id: string;
  user_id: string;
  reason:
    | 'out_of_syllabus'
    | 'wrong_question'
    | 'wrong_options'
    | 'wrong_answer'
    | 'wrong_figure'
    | 'wrong_explanation'
    | 'other';
  note: Generated<string>;
  status: Generated<'open' | 'done'>;
  created_at: Generated<number>;
  resolved_at: number | null;
  resolved_by: string | null;
}

export interface PeopleDB extends PeopleAuthDB {
  question_user_flags: QuestionUserFlagsTable;
  test_attempts: TestAttemptsTable;
  custom_roles: CustomRolesTable;
  custom_role_grants: CustomRoleGrantsTable;
  user_custom_roles: UserCustomRolesTable;
  businesses: BusinessesTable;
  school_businesses: SchoolBusinessesTable;
  plan_tiers: PlanTiersTable;
}

export const PEOPLE_COLUMNS = {
  question_user_flags: [
    'id',
    'question_id',
    'user_id',
    'reason',
    'note',
    'status',
    'created_at',
    'resolved_at',
    'resolved_by',
  ],
  test_attempts: [
    'id',
    'user_id',
    'kind',
    'exam',
    'test_key',
    'title',
    'question_count',
    'correct_count',
    'wrong_count',
    'score',
    'max_score',
    'duration_seconds',
    'started_at',
    'submitted_at',
  ],
  user_onboarding: [
    'user_id',
    'exams',
    'target_year',
    'classes',
    'subjects',
    'skipped',
    'created_at',
    'updated_at',
  ],
  user_suspensions: ['user_id', 'reason', 'suspended_by', 'created_at'],
  custom_roles: ['id', 'name', 'description', 'created_by', 'created_at', 'updated_at'],
  custom_role_grants: ['role_id', 'permission'],
  user_custom_roles: ['user_id', 'role_id', 'assigned_by', 'created_at'],
  businesses: ['id', 'name', 'created_by', 'created_at'],
  school_businesses: ['school_id', 'business_id', 'created_at'],
  plan_tiers: [
    'key',
    'title',
    'description',
    'pricing',
    'monthly_paise',
    'yearly_paise',
    'highlight',
    'badge',
    'button_text',
    'features',
    'ai_monthly_micros',
    'staff_seats',
    'student_seats',
    'flags',
    'product_monthly',
    'product_yearly',
    'active',
    'sort_order',
    'updated_at',
  ],
} as const;
