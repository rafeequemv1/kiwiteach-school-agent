import type { Generated } from 'kysely';
import { BILLING_COLUMNS, type BillingDB } from './schema-billing';
import { DEMO_STARTS_COLUMNS, type DemoStartsTable, USERS_COLUMNS } from './schema-demo';
import { PAPER_PRINT_COLUMNS, type PaperPrintDB } from './schema-paper-print';
import { type PeopleAuthDB, PLATFORM_COLUMNS, type PlatformDB } from './schema-platform';
import {
  type ChaptersTable,
  CLASS_TEST_COLUMNS,
  type ClassTestDB,
  type KnowledgeBasesTable,
  type PlatformRolesTable,
  QUESTION_BANK_COLUMNS,
  type QuestionBankGrantsTable,
  type QuestionBankNeetTable,
  type QuestionReviewMarksTable,
  REVIEW_COLUMNS,
  type ReviewerPayoutsTable,
  type SchoolQuestionBanksView,
} from './schema-question-bank';
import { SCHOOL_COLUMNS, type SchoolsTable } from './schema-schools';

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
  account_type: AccountType | null;
  created_at: Generated<number>;
  updated_at: Generated<number>;
  demo_expires_at: Generated<number | null>; // demo accounts only (0036): deletion time
  piqo_visitor_id: Generated<string | null>; // Piqo signup attribution (0076)
}

export type AccountType = 'student' | 'teacher';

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

// Exam content moved from Supabase (migrations/0002_content.sql): same names and
// columns as before. Ids are UUID text, times ISO-8601 text, JSON as JSON text,
// booleans 0/1.

export interface PyqQuestionsNeetTable {
  id: string;
  created_at: string;
  updated_at: string;
  question_text: string;
  options: string | null;
  correct_index: number | null;
  explanation: string | null;
  question_type: string;
  difficulty: string | null;
  subject_name: string | null;
  chapter_name: string | null;
  topic_tag: string | null;
  class_name: string | null;
  year: number | null;
  source_exam: string | null;
  paper_code: string | null;
  image_url: string | null;
  source_figure_url: string | null;
  metadata: string;
  uploaded_by: string | null;
  choice_a: string | null;
  choice_b: string | null;
  choice_c: string | null;
  choice_d: string | null;
  correct_answer: string | null;
  question_format: string;
  upload_set_id: string | null;
  sample_key: number;
  kb_id: string | null;
  tags: string;
  time_to_solve: number | null;
}

export interface MockDatabasesTable {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  knowledge_base_id: string | null;
  sort_order: number;
  is_active: number;
  created_at: string;
  updated_at: string;
}

export interface MockTestsTable {
  id: string;
  database_id: string;
  title: string;
  description: string | null;
  duration_minutes: number;
  question_count: number;
  marks_correct: number;
  marks_wrong: number;
  marks_unattempted: number;
  access_tier: string;
  is_published: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
  slug: string;
}

export interface MockTestQuestionsTable {
  id: string;
  mock_test_id: string;
  sort_order: number;
  stem_html: string;
  options: string;
  correct_key: string | null;
  explanation_html: string | null;
  created_at: string;
  updated_at: string;
  class_name: string | null;
  subject_name: string | null;
  chapter_name: string | null;
}

export interface MockTestReportsTable {
  id: string;
  user_id: string;
  mock_test_id: string;
  started_at: string;
  submitted_at: string;
  duration_seconds: number | null;
  score: number;
  max_score: number;
  correct_count: number;
  wrong_count: number;
  unattempted_count: number;
  answers: string;
  status: 'submitted';
}

/** Tables the API reaches through the tenant guard. */
export interface DB extends ClassTestDB, PaperPrintDB, BillingDB, PlatformDB {
  users: UsersTable;
  schools: SchoolsTable;
  memberships: MembershipsTable;
  audit_log: AuditLogTable;
  ai_budgets: AiBudgetsTable;
  ai_spend: AiSpendTable;
  ai_usage: AiUsageTable;
  pyq_questions_neet: PyqQuestionsNeetTable;
  b2c_mock_databases: MockDatabasesTable;
  b2c_mock_tests: MockTestsTable;
  b2c_mock_test_questions: MockTestQuestionsTable;
  b2c_mock_test_reports: MockTestReportsTable;
  knowledge_bases: KnowledgeBasesTable;
  chapters: ChaptersTable;
  question_bank_neet: QuestionBankNeetTable;
  question_bank_grants: QuestionBankGrantsTable;
  school_question_banks: SchoolQuestionBanksView;
  platform_roles: PlatformRolesTable;
  question_review_marks: QuestionReviewMarksTable;
  reviewer_payouts: ReviewerPayoutsTable;
}

/** Views: read like tables, but not tables (no columns check, no STRICT). */
export const VIEWS = ['school_question_banks'] as const;

/** Tables only the sign-in code may touch. */
export interface AuthDB extends PeopleAuthDB {
  users: UsersTable;
  user_identities: UserIdentitiesTable;
  email_codes: EmailCodesTable;
  sessions: SessionsTable;
  demo_starts: DemoStartsTable;
}

export type AllTables = Omit<DB, (typeof VIEWS)[number]> & AuthDB;

type Columns<T> = Extract<keyof T, string>;

/** Every column of every table, checked both ways against the interfaces above. */
export const TABLE_COLUMNS = {
  users: USERS_COLUMNS,
  user_identities: ['provider', 'subject', 'user_id', 'created_at'],
  email_codes: ['email', 'code_hash', 'attempts', 'expires_at', 'created_at', 'send_day', 'sends'],
  sessions: ['token_hash', 'user_id', 'created_at', 'refreshed_at', 'expires_at'],
  demo_starts: DEMO_STARTS_COLUMNS,
  schools: SCHOOL_COLUMNS,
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
  pyq_questions_neet: [
    'id',
    'created_at',
    'updated_at',
    'question_text',
    'options',
    'correct_index',
    'explanation',
    'question_type',
    'difficulty',
    'subject_name',
    'chapter_name',
    'topic_tag',
    'class_name',
    'year',
    'source_exam',
    'paper_code',
    'image_url',
    'source_figure_url',
    'metadata',
    'uploaded_by',
    'choice_a',
    'choice_b',
    'choice_c',
    'choice_d',
    'correct_answer',
    'question_format',
    'upload_set_id',
    'sample_key',
    'kb_id',
    'tags',
    'time_to_solve',
  ],
  b2c_mock_databases: [
    'id',
    'slug',
    'name',
    'description',
    'knowledge_base_id',
    'sort_order',
    'is_active',
    'created_at',
    'updated_at',
  ],
  b2c_mock_tests: [
    'id',
    'database_id',
    'title',
    'description',
    'duration_minutes',
    'question_count',
    'marks_correct',
    'marks_wrong',
    'marks_unattempted',
    'access_tier',
    'is_published',
    'sort_order',
    'created_at',
    'updated_at',
    'slug',
  ],
  b2c_mock_test_questions: [
    'id',
    'mock_test_id',
    'sort_order',
    'stem_html',
    'options',
    'correct_key',
    'explanation_html',
    'created_at',
    'updated_at',
    'class_name',
    'subject_name',
    'chapter_name',
  ],
  b2c_mock_test_reports: [
    'id',
    'user_id',
    'mock_test_id',
    'started_at',
    'submitted_at',
    'duration_seconds',
    'score',
    'max_score',
    'correct_count',
    'wrong_count',
    'unattempted_count',
    'answers',
    'status',
  ],
  ...QUESTION_BANK_COLUMNS,
  ...REVIEW_COLUMNS,
  ...CLASS_TEST_COLUMNS,
  ...PAPER_PRINT_COLUMNS,
  ...BILLING_COLUMNS,
  ...PLATFORM_COLUMNS,
} as const satisfies { [T in keyof AllTables]: readonly Columns<AllTables[T]>[] };

type Listed = typeof TABLE_COLUMNS;
type Missing = {
  [T in keyof AllTables]: Exclude<Columns<AllTables[T]>, Listed[T][number]>;
}[keyof AllTables];
// Fails to compile if an interface has a column that TABLE_COLUMNS does not list.
const _noMissingColumns: [Missing] extends [never] ? true : Missing = true;
void _noMissingColumns;

/** Tables from Supabase the API cannot reach yet (no rule, no types): for the syllabus. */
export const UNREACHABLE_TABLES = [
  'kb_classes',
  'subjects',
  'syllabus_sets',
  'syllabus_entries',
] as const;
