import type { PlatformRole } from './guard';

/** Who may reach each table through the API. See guard.ts for how rules are proved. */

export interface Via {
  column: string;
  through: string;
  throughColumn: string;
}

export interface Rule {
  school?: readonly string[];
  user?: readonly string[];
  via?: readonly Via[];
  /**
   * Unguessable columns (an exam's join code): a read that pins one to a value
   * may see that row without belonging to its school. Never allows writes.
   */
  secret?: readonly string[];
  /**
   * Rows anyone may read when the query pins `column` to one of `values`
   * (`=` or `in`): published blog posts, never drafts. Never allows writes.
   */
  visibleWhen?: { column: string; values: readonly string[] };
  /** Readable by everyone, writable by no one (shared exam content). */
  public?: true;
  /** Never written through the API (licensed content, grants made by operators). */
  readOnly?: true;
  /** Platform roles that may read every row, without a pin. */
  platformRead?: readonly PlatformRole[];
  /** Platform roles that may write any row (the route checks anything finer). */
  platformWrite?: readonly PlatformRole[];
  /**
   * A platform-wide total that holds no school's or person's data (the AI
   * spend ceiling): readable, insertable and updatable in any school scope,
   * never deleted.
   */
  counter?: true;
  /** Columns that identify the owner; never updatable. */
  keys: readonly string[];
}

const SCHOOL_OWNED: Rule = { school: ['school_id'], keys: ['school_id'] };
const PUBLIC_CONTENT: Rule = { public: true, keys: [] };
/** Question bank content: readable only through a collection the school may use. */
const STAFF: readonly PlatformRole[] = ['reviewer', 'operator'];
const licensed = (column: string, through: string, throughColumn: string): Rule => ({
  via: [{ column, through, throughColumn }],
  readOnly: true,
  platformRead: STAFF,
  keys: [],
});

const OPERATOR_ONLY = (keys: readonly string[]): Rule => ({
  readOnly: true,
  platformRead: ['operator'],
  platformWrite: ['operator'],
  keys,
});

export const RULES: Readonly<Record<string, Rule>> = {
  users: {
    user: ['id'],
    via: [{ column: 'id', through: 'memberships', throughColumn: 'user_id' }],
    // Operators see reviewers' names and emails to manage reviews and pay.
    platformRead: ['operator'],
    keys: ['id', 'email'],
  },
  schools: {
    school: ['id'],
    user: ['created_by'],
    via: [
      { column: 'id', through: 'memberships', throughColumn: 'school_id' },
      { column: 'id', through: 'school_businesses', throughColumn: 'school_id' }, // business owners
    ],
    // A teacher finds the school they are joining by its staff code.
    secret: ['staff_code'],
    // Operators see every school (question reports, budgets, grants).
    platformRead: ['operator'],
    keys: ['id', 'created_by'],
  },
  memberships: {
    school: ['school_id'],
    user: ['user_id'],
    platformRead: ['operator'],
    keys: ['school_id', 'user_id'],
  },
  // Operators note the changes they make to a school (its AI allowance, banks).
  audit_log: { ...SCHOOL_OWNED, platformWrite: ['operator'] },
  // Operators set each school's AI allowance; schools only read theirs.
  ai_budgets: { ...SCHOOL_OWNED, platformRead: ['operator'], platformWrite: ['operator'] },
  ai_spend: { ...SCHOOL_OWNED, platformRead: ['operator'] },
  // A teacher reads their own usage across schools (the daily question limit);
  // operators read totals for the DB assistant.
  ai_usage: { ...SCHOOL_OWNED, user: ['user_id'], platformRead: ['operator'] },
  // Every school's AI reservations also book against this month's total.
  // Operators' own AI tools (content tools' suggestions) book against it directly.
  ai_platform_spend: {
    counter: true,
    platformRead: ['operator'],
    platformWrite: ['operator'],
    keys: ['month'],
  },
  // Operators add and correct past-year questions (content tools).
  pyq_questions_neet: { ...PUBLIC_CONTENT, platformWrite: ['operator'] },
  b2c_mock_databases: PUBLIC_CONTENT,
  // Operators publish, hide and price mock tests.
  b2c_mock_tests: { ...PUBLIC_CONTENT, platformWrite: ['operator'] },
  b2c_mock_test_questions: PUBLIC_CONTENT,
  b2c_mock_test_reports: {
    user: ['user_id'],
    platformRead: ['operator'],
    keys: ['id', 'user_id', 'mock_test_id'],
  },
  // Which collections each school may use: granted by operators, never by the API.
  question_bank_grants: {
    school: ['school_id'],
    readOnly: true,
    platformRead: ['operator'],
    platformWrite: ['operator'],
    keys: ['school_id', 'kb_id'],
  },
  // View: the grants plus the catalog collections every school may use.
  school_question_banks: { school: ['school_id'], readOnly: true, keys: ['school_id', 'kb_id'] },
  // Operators create, rename and delete collections (decision 0024).
  knowledge_bases: {
    ...licensed('id', 'school_question_banks', 'kb_id'),
    platformWrite: ['operator'],
    keys: ['id'],
  },
  // Operators keep the syllabus: add, rename and reorder chapters (content tools).
  chapters: {
    ...licensed('kb_id', 'school_question_banks', 'kb_id'),
    platformWrite: ['operator'],
    keys: ['id', 'kb_id'],
  },
  chapter_topics: {
    ...licensed('chapter_id', 'chapters', 'id'),
    platformWrite: ['operator'],
    keys: ['id', 'chapter_id'],
  },
  // Reviewers correct the questions they reviewed (the route checks which).
  question_bank_neet: {
    ...licensed('chapter_id', 'chapters', 'id'),
    platformWrite: STAFF,
    keys: ['id'],
  },
  // Blog posts: operators write them; anyone reads the published ones (decision 0022).
  blog_posts: {
    visibleWhen: { column: 'status', values: ['published', 'scheduled'] },
    platformRead: ['operator'],
    platformWrite: ['operator'],
    keys: ['id'],
  },
  // Operators grant and take away staff roles.
  platform_roles: {
    user: ['user_id'],
    readOnly: true,
    platformRead: ['operator'],
    platformWrite: ['operator'],
    keys: [],
  },
  // A reviewer writes only their own marks; every reviewer sees which questions are taken.
  question_review_marks: {
    user: ['reviewer_id'],
    platformRead: STAFF,
    platformWrite: ['operator'],
    keys: ['id', 'question_id', 'reviewer_id'],
  },
  // Recorded by operators; each reviewer reads their own.
  reviewer_payouts: {
    user: ['reviewer_id'],
    readOnly: true,
    platformRead: ['operator'],
    platformWrite: ['operator'],
    keys: ['id', 'reviewer_id', 'paid_by'],
  },
  // A school's reports on bank questions; operators see and dismiss all of them.
  question_flags: {
    school: ['school_id'],
    platformRead: ['operator'],
    platformWrite: ['operator'],
    keys: ['school_id', 'question_id', 'reason', 'flagged_by'],
  },
  class_tests: { school: ['school_id'], keys: ['id', 'school_id', 'created_by'] },
  class_test_questions: { school: ['school_id'], keys: ['test_id', 'school_id'] },
  school_paper_settings: SCHOOL_OWNED,
  class_test_layouts: { school: ['school_id'], keys: ['test_id', 'school_id'] },
  class_test_variants: { school: ['school_id'], keys: ['test_id', 'school_id'] },
  // OMR results of printed tests (decision 0020).
  paper_result_settings: { school: ['school_id'], keys: ['test_id', 'school_id'] },
  paper_results: { school: ['school_id'], keys: ['id', 'test_id', 'school_id'] },
  class_test_folders: { school: ['school_id'], keys: ['id', 'school_id', 'created_by'] },
  class_test_classes: { school: ['school_id'], keys: ['test_id', 'class_id', 'school_id'] },
  // Exam blueprints: KiwiTeach's, read by every school's teachers.
  exam_blueprints: { ...PUBLIC_CONTENT, platformWrite: ['operator'], keys: ['id'] },
  // Teachers manage their school's exams; a student reads one by its code, or
  // through their own attempt.
  online_exams: {
    school: ['school_id'],
    secret: ['code'],
    via: [
      { column: 'id', through: 'exam_attempts', throughColumn: 'exam_id' },
      { column: 'id', through: 'exam_classes', throughColumn: 'exam_id' },
    ],
    keys: ['id', 'school_id', 'created_by', 'code'],
  },
  // Written only by the student (their requests and their attempt's Durable
  // Object); teachers read them through their school's exams.
  exam_attempts: {
    user: ['user_id'],
    via: [{ column: 'exam_id', through: 'online_exams', throughColumn: 'id' }],
    keys: ['exam_id', 'user_id', 'attempt_no', 'school_id'],
  },
  // Staff manage classes; anyone with a class's code may read that class (to
  // join it), and students read the classes they are on the roster of.
  school_classes: {
    school: ['school_id'],
    secret: ['join_code'],
    via: [{ column: 'id', through: 'school_students', throughColumn: 'class_id' }],
    // Operators see each school's classes (Admin > Business).
    platformRead: ['operator'],
    keys: ['id', 'school_id'],
  },
  // The roster. A student reads their own entries (to find assigned exams).
  school_students: {
    school: ['school_id'],
    user: ['user_id'],
    platformRead: ['operator'],
    keys: ['id', 'school_id'],
  },
  // Students see exams set for their class through their roster entry.
  exam_classes: {
    school: ['school_id'],
    via: [{ column: 'class_id', through: 'school_students', throughColumn: 'class_id' }],
    keys: ['exam_id', 'class_id', 'school_id'],
  },
  // A school's invitations; the invited person reads theirs by their verified email.
  school_invites: { school: ['school_id'], secret: ['email'], keys: ['school_id', 'email'] },
  // A student's practice sets; staff of the school read them for reports.
  practice_sessions: {
    school: ['school_id'],
    user: ['user_id'],
    keys: ['id', 'school_id', 'user_id'],
  },
  // Chapters and topics a school leaves out of question selection.
  syllabus_exclusions: { ...SCHOOL_OWNED, keys: ['id', 'school_id'] },
  // Teachers' notes for parents on a student's report card.
  report_notes: { ...SCHOOL_OWNED, keys: ['school_id', 'student_id'] },
  // AI chats are private to the teacher who started them, even within a school.
  ai_chats: { user: ['user_id'], keys: ['id', 'user_id', 'school_id'] },
  ai_messages: { user: ['user_id'], keys: ['id', 'chat_id', 'user_id'] },
  ai_skills: { user: ['user_id'], keys: ['id', 'user_id'] },
  ai_memories: { user: ['user_id'], keys: ['id', 'user_id'] },
  // Paid plans (decision 0017). Written only by the payment webhook (after its
  // signature check, in the school's scope) and by operators; a school's
  // routes only read them. A webhook finds the school of an event by its
  // provider ids, which are unguessable.
  school_plans: { ...SCHOOL_OWNED, platformRead: ['operator'], platformWrite: ['operator'] },
  subscriptions: {
    ...SCHOOL_OWNED,
    secret: ['id'],
    platformRead: ['operator'],
    keys: ['id', 'school_id'],
  },
  payments: {
    ...SCHOOL_OWNED,
    secret: ['id'],
    platformRead: ['operator'],
    platformWrite: ['operator'],
    keys: ['id', 'school_id'],
  },
  billing_events: { ...SCHOOL_OWNED, keys: ['id', 'school_id'] },
  billing_checkouts: { ...SCHOOL_OWNED, secret: ['id'], keys: ['id', 'school_id'] },
  // Banks included in each plan: operators choose them; schools reach them
  // only through school_question_banks.
  plan_question_banks: {
    readOnly: true,
    platformRead: ['operator'],
    platformWrite: ['operator'],
    keys: [],
  },
  // Study materials (decision 0023): a school reads a collection's materials
  // through school_question_banks, like its questions; operators publish them.
  study_materials: {
    via: [{ column: 'kb_id', through: 'school_question_banks', throughColumn: 'kb_id' }],
    readOnly: true,
    platformRead: ['operator'],
    platformWrite: ['operator'],
    keys: ['id', 'kb_id'],
  },
  // The operators' source-paper bank: no school or person reaches it.
  reference_questions: {
    readOnly: true,
    platformRead: ['operator'],
    platformWrite: ['operator'],
    keys: ['id'],
  },
  ai_tool_approvals: { user: ['user_id'], keys: ['key', 'chat_id', 'school_id', 'user_id'] },
  // The AI chat's saved outputs and a teacher's MCP servers: private to the
  // teacher, like their chats; routes also pin the school.
  ai_saved_outputs: { user: ['user_id'], keys: ['id', 'user_id', 'school_id'] },
  mcp_servers: { user: ['user_id'], keys: ['id', 'user_id', 'school_id'] },
  // Files attached in the AI chat and the questions it drafts from them. A
  // file belongs to its school (the upload limit counts the school's files)
  // and routes read only the teacher's own; drafts are the teacher's alone.
  ai_attachments: {
    school: ['school_id'],
    user: ['user_id'],
    keys: ['id', 'user_id', 'school_id'],
  },
  ai_question_drafts: { user: ['user_id'], keys: ['id', 'user_id', 'school_id'] },
  // The school's own questions and the class tests that use them.
  school_questions: { school: ['school_id'], keys: ['id', 'school_id'] },
  class_test_own_questions: { school: ['school_id'], keys: ['test_id', 'school_id'] },
  // KiwiTeach's own branding, AI models and prompt overrides (decision 0021):
  // the app reads them for everyone; only operators change them.
  platform_branding: { ...PUBLIC_CONTENT, platformWrite: ['operator'], keys: ['id'] },
  platform_ai_settings: { ...PUBLIC_CONTENT, platformWrite: ['operator'], keys: ['slot'] },
  prompt_versions: { ...PUBLIC_CONTENT, platformWrite: ['operator'], keys: ['id', 'key'] },
  platform_audit_log: { platformRead: ['operator'], platformWrite: ['operator'], keys: ['id'] },
  // Knowledge files, generation prompt sets, jobs and AI drafts (decision 0024):
  // operators' tools only; no school or person reaches them.
  kb_files: OPERATOR_ONLY(['id', 'kb_id', 'chapter_id']),
  kb_prompt_sets: OPERATOR_ONLY(['id']),
  kb_prompt_versions: OPERATOR_ONLY(['id', 'set_id']),
  kb_gen_jobs: OPERATOR_ONLY(['id', 'kb_id']),
  kb_gen_items: OPERATOR_ONLY(['id', 'job_id', 'chapter_id']),
  kb_question_drafts: OPERATOR_ONLY(['id', 'kb_id']),
  // People & access (migrations 0057 to 0059). Suspensions: operators only;
  // the sign-in code reads them outside the guard.
  user_suspensions: { platformRead: ['operator'], platformWrite: ['operator'], keys: ['user_id'] },
  // Custom roles and their grants: names, not personal data; the permission
  // check reads them for everyone, only operators change them.
  custom_roles: { ...PUBLIC_CONTENT, platformWrite: ['operator'], keys: ['id'] },
  custom_role_grants: { ...PUBLIC_CONTENT, platformWrite: ['operator'], keys: [] },
  // Each person reads their own custom role (the permission check); operators assign them.
  user_custom_roles: {
    user: ['user_id'],
    readOnly: true,
    platformRead: ['operator'],
    platformWrite: ['operator'],
    keys: ['user_id'],
  },
  // Operators group schools into businesses; an owner reads theirs through business_owners.
  businesses: {
    via: [{ column: 'id', through: 'business_owners', throughColumn: 'business_id' }],
    platformRead: ['operator'],
    platformWrite: ['operator'],
    keys: ['id'],
  },
  school_businesses: {
    via: [{ column: 'business_id', through: 'business_owners', throughColumn: 'business_id' }],
    platformRead: ['operator'],
    platformWrite: ['operator'],
    keys: ['school_id'],
  },
  // Who runs each business: each owner reads their own rows; operators assign them.
  business_owners: { ...OPERATOR_ONLY(['business_id', 'user_id']), user: ['user_id'] },
  // A teacher's MCP access tokens: their own; the MCP endpoint finds one by its (unguessable) hash.
  personal_access_tokens: {
    user: ['user_id'],
    secret: ['token_hash'],
    keys: ['id', 'user_id', 'school_id', 'token_hash', 'prefix'],
  },
  // Subscription tiers: everyone reads them (Plan & billing, the webhook); operators edit.
  plan_tiers: { ...PUBLIC_CONTENT, platformWrite: ['operator'], keys: ['key'] },
  // Which questions a school used in its tests, exams and papers: its own only.
  question_usage: { ...SCHOOL_OWNED, keys: ['school_id', 'question_id', 'kind', 'source_id'] },
  // Embeddings and the AI quality check: operators' tools. Reviewers clear a
  // question's embedding when they correct it, so the backfill embeds it again.
  question_embeddings: {
    platformRead: ['operator'],
    platformWrite: STAFF,
    keys: ['source', 'question_id'],
  },
  question_quality_checks: {
    platformRead: ['operator'],
    platformWrite: ['operator'],
    keys: ['question_id'],
  },
  question_quality_findings: {
    platformRead: ['operator'],
    platformWrite: ['operator'],
    keys: ['id', 'question_id'],
  },
  // Bulk AI enrichment's log (migration 0079): operators only.
  question_enrich_log: {
    platformRead: ['operator'],
    platformWrite: ['operator'],
    keys: ['id', 'job_id', 'run_id', 'question_id'],
  },
  // A signed-in user's failed request records itself; operators read them all (DB assistant).
  app_errors: { user: ['user_id'], platformRead: ['operator'], keys: ['id', 'user_id'] },
  // Platform AI skills: every teacher reads the enabled ones; only operators write them.
  platform_skills: {
    visibleWhen: { column: 'status', values: ['enabled'] },
    platformRead: ['operator'],
    platformWrite: ['operator'],
    keys: ['id'],
  },
};
