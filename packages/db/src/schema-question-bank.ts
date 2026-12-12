import type { Generated } from 'kysely';
import type { PlatformRole } from './guard';
import { AI_CHAT_COLUMNS, type AiChatDB } from './schema-ai-chat';
import {
  CLASS_TEST_WORKFLOW_COLUMNS,
  type ClassTestStatus,
  type ClassTestWorkflowDB,
} from './schema-class-test-workflow';
import { CONTENT_TOOL_COLUMNS, type ContentToolsDB } from './schema-content-tools';
import { ONLINE_EXAM_COLUMNS, type OnlineExamDB } from './schema-online-exams';
import { PRACTICE_COLUMNS, type PracticeDB } from './schema-practice';
import { SCHOOL_EXTRAS_COLUMNS, type SchoolExtrasDB } from './schema-schools';

// The question bank (migrations/0002_content.sql and 0004_question_bank.sql).
// Content columns are as moved from Supabase: ids UUID text, times ISO-8601
// text, JSON as JSON text, booleans 0/1. The API reads these and never writes.

export interface KnowledgeBasesTable {
  id: string;
  user_id: string | null;
  name: string;
  description: string | null;
  created_at: string;
  is_catalog: number;
  /** The exam the collection is for (migration 0060). */
  exam: string | null;
}

export interface ChaptersTable {
  id: string;
  subject_id: string;
  subject_name: string | null;
  class_id: string;
  class_name: string | null;
  kb_id: string;
  kb_name: string | null;
  name: string;
  chapter_number: number | null;
  raw_text: string | null;
  pdf_path: string | null;
  pdf_name: string | null;
  doc_path: string | null;
  doc_name: string | null;
  figures_metadata: string | null;
  status: string | null;
  created_at: string;
  biology_branch: string | null;
}

export interface QuestionBankNeetTable {
  id: string;
  chapter_id: string | null;
  question_text: string;
  options: string | null;
  correct_index: number | null;
  difficulty: string | null;
  question_type: string | null;
  explanation: string | null;
  figure_url: string | null;
  column_a: string | null;
  column_b: string | null;
  correct_matches: string | null;
  page_number: number | null;
  created_at: string;
  chapter_name: string | null;
  subject_name: string | null;
  class_name: string | null;
  user_id: string | null;
  source_figure_url: string | null;
  topic_tag: string | null;
  prompt_set_id: string | null;
  prompt_generation_source: string | null;
  generation_model: string | null;
  prompt_set_name: string | null;
  source_figure_index: number | null;
  source: string;
  option_image_urls: string;
  visual_type: string;
  sample_key: number;
  student_batch: string;
  figure_high_density: number;
  concept_index: number;
  time_to_solve: number | null;
  source_passages: string | null;
  quality_rating: number | null;
  stem_image_urls: string;
  figure_layout: string;
  tags: string;
  /** Content tools (migration 0030): retired questions stay for old tests. */
  retired_at: number | null;
  retired_by: string | null;
  retire_reason: 'wrong' | 'duplicate' | 'out_of_syllabus' | 'other' | null;
  duplicate_of: string | null;
  stem_hash: string | null;
}

export interface QuestionBankGrantsTable {
  school_id: string;
  kb_id: string;
  created_at: Generated<number>;
}

/** A view: the grants plus every catalog collection, for every school. */
export interface SchoolQuestionBanksView {
  school_id: string;
  kb_id: string;
}

export const QUESTION_BANK_COLUMNS = {
  knowledge_bases: ['id', 'user_id', 'name', 'description', 'created_at', 'is_catalog', 'exam'],
  chapters: [
    'id',
    'subject_id',
    'subject_name',
    'class_id',
    'class_name',
    'kb_id',
    'kb_name',
    'name',
    'chapter_number',
    'raw_text',
    'pdf_path',
    'pdf_name',
    'doc_path',
    'doc_name',
    'figures_metadata',
    'status',
    'created_at',
    'biology_branch',
  ],
  question_bank_neet: [
    'id',
    'chapter_id',
    'question_text',
    'options',
    'correct_index',
    'difficulty',
    'question_type',
    'explanation',
    'figure_url',
    'column_a',
    'column_b',
    'correct_matches',
    'page_number',
    'created_at',
    'chapter_name',
    'subject_name',
    'class_name',
    'user_id',
    'source_figure_url',
    'topic_tag',
    'prompt_set_id',
    'prompt_generation_source',
    'generation_model',
    'prompt_set_name',
    'source_figure_index',
    'source',
    'option_image_urls',
    'visual_type',
    'sample_key',
    'student_batch',
    'figure_high_density',
    'concept_index',
    'time_to_solve',
    'source_passages',
    'quality_rating',
    'stem_image_urls',
    'figure_layout',
    'tags',
    'retired_at',
    'retired_by',
    'retire_reason',
    'duplicate_of',
    'stem_hash',
  ],
  question_bank_grants: ['school_id', 'kb_id', 'created_at'],
} as const;

export interface PlatformRolesTable {
  user_id: string;
  role: PlatformRole;
  created_at: Generated<number>;
}

export interface QuestionReviewMarksTable {
  id: string;
  question_id: string;
  reviewer_id: string;
  mark_wrong: Generated<number>;
  mark_out_of_syllabus: Generated<number>;
  mark_latex_issue: Generated<number>;
  mark_figure_issue: Generated<number>;
  mark_choices_issue: Generated<number>;
  mark_wrong_answer_key: Generated<number>;
  mark_looks_good: Generated<number>;
  notes: string | null;
  quality_rating: number | null;
  difficulty: 'Easy' | 'Medium' | 'Hard' | null;
  review_started_at: number | null;
  review_duration_ms: number | null;
  admin_status: Generated<'open' | 'approved' | 'dismissed'>;
  admin_reviewed_at: number | null;
  admin_reviewed_by: string | null;
  created_at: Generated<number>;
  updated_at: Generated<number>;
}

export interface ReviewerPayoutsTable {
  id: string;
  reviewer_id: string;
  amount_rupees: number;
  note: string | null;
  paid_at: number;
  paid_by: string;
  created_at: Generated<number>;
}

export const REVIEW_COLUMNS = {
  platform_roles: ['user_id', 'role', 'created_at'],
  reviewer_payouts: [
    'id',
    'reviewer_id',
    'amount_rupees',
    'note',
    'paid_at',
    'paid_by',
    'created_at',
  ],
  question_review_marks: [
    'id',
    'question_id',
    'reviewer_id',
    'mark_wrong',
    'mark_out_of_syllabus',
    'mark_latex_issue',
    'mark_figure_issue',
    'mark_choices_issue',
    'mark_wrong_answer_key',
    'mark_looks_good',
    'notes',
    'quality_rating',
    'difficulty',
    'review_started_at',
    'review_duration_ms',
    'admin_status',
    'admin_reviewed_at',
    'admin_reviewed_by',
    'created_at',
    'updated_at',
  ],
} as const;

export interface QuestionFlagsTable {
  school_id: string;
  question_id: string;
  reason: 'out_of_syllabus' | 'incorrect_figure';
  flagged_by: string;
  created_at: Generated<number>;
}

export interface ClassTestsTable {
  id: string;
  school_id: string;
  created_by: string;
  name: string;
  created_at: Generated<number>;
  updated_at: Generated<number>;
  folder_id: string | null;
  status: Generated<ClassTestStatus>;
  scheduled_on: string | null;
  /** Migration 0091: a multiple-choice paper, or a written one (class_test_written_questions). */
  paper_kind: Generated<'mcq' | 'written'>;
  subject: string | null;
}

export interface ClassTestQuestionsTable {
  test_id: string;
  school_id: string;
  question_id: string;
  position: number;
}

/** Tables for teachers' question reports and class tests (part of DB). */
/** Tables added after the question bank: class tests, online exams, the AI chat. */
export interface ClassTestDB
  extends OnlineExamDB,
    AiChatDB,
    SchoolExtrasDB,
    ContentToolsDB,
    ClassTestWorkflowDB,
    PracticeDB {
  question_flags: QuestionFlagsTable;
  class_tests: ClassTestsTable;
  class_test_questions: ClassTestQuestionsTable;
}

export const CLASS_TEST_COLUMNS = {
  question_flags: ['school_id', 'question_id', 'reason', 'flagged_by', 'created_at'],
  class_tests: [
    'id',
    'school_id',
    'created_by',
    'name',
    'created_at',
    'updated_at',
    'folder_id',
    'status',
    'scheduled_on',
    'paper_kind',
    'subject',
  ],
  class_test_questions: ['test_id', 'school_id', 'question_id', 'position'],
  ...ONLINE_EXAM_COLUMNS,
  ...AI_CHAT_COLUMNS,
  ...SCHOOL_EXTRAS_COLUMNS,
  ...CONTENT_TOOL_COLUMNS,
  ...CLASS_TEST_WORKFLOW_COLUMNS,
  ...PRACTICE_COLUMNS,
} as const;
