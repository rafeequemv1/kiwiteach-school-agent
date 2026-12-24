import type { FigureLayout } from '@kiwiteach/questions/figures';
import type { OptionImageUrlMap } from '@kiwiteach/questions/option-images';
import type { Scoring } from '@kiwiteach/questions/scoring';
import type { QuestionBankStudentBatchFilter } from '../../services/questionBankStudentBatch';
import type { QuestionSourcePassage } from '../../services/questionSourcePassages';
export type QuestionType = 'mcq' | 'reasoning' | 'matching' | 'statements' | 'descriptive';

export interface Question {
  id: string;
  originalId?: string;
  type: QuestionType;
  text: string;
  options: string[];
  optionImageUrls?: OptionImageUrlMap | null;
  option_image_urls?: OptionImageUrlMap | null;
  optionFigurePrompts?: string[];
  visualType?: 'none' | 'figure' | 'option_board' | 'option_images' | null;
  visual_type?: 'none' | 'figure' | 'option_board' | 'option_images' | null;
  correctIndex: number;
  explanation: string;
  /** How a past paper marks this question; without it a right answer is +4 and a wrong one −1. */
  scoring?: Scoring | null;
  /** A table printed in the question, with its headings. */
  table?: { head: string[]; rows: string[][]; after?: string } | null;
  /** A diagram shown inside the explanation. */
  explanationFigure?: { url: string; note?: string } | null;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  figurePrompt?: string;
  sourceImageIndex?: number;
  figureDataUrl?: string;
  sourceFigureDataUrl?: string;
  figure_url?: string;
  source_figure_url?: string;
  /** Extra stem figures keyed "0"–"3" (A–D). Slot 0 mirrors figure_url. */
  stemImageUrls?: OptionImageUrlMap | null;
  stem_image_urls?: OptionImageUrlMap | null;
  /** auto | grid_2x2 | column — stem and choice figure blocks. */
  figureLayout?: FigureLayout | null;
  figure_layout?: FigureLayout | null;
  /** Dense labels / small diagram text — boost height when the active figure tier is large. */
  figureHighDensity?: boolean;
  figureDimensions?: { width: number; height: number };
  pdfImageIndex?: number;
  columnA?: string[];
  columnB?: string[];
  column_a?: string[];
  column_b?: string[];
  correctMatches?: number[];
  sourceChapterId?: string;
  sourceChapterName?: string;
  sourceSubjectName?: string;
  /** Branch discriminator from `chapters.biology_branch`: Botany vs Zoology section labels (field name is historical). */
  sourceBiologyBranch?: 'botany' | 'zoology' | null;
  pageNumber?: number | string;
  // Metadata for syllabus alignment
  topic_tag?: string;
  /** Past-paper questions whose chapter left the syllabus: shown as a small tag on the question. */
  syllabusNote?: string;
  /** Extra related topic labels (jsonb string[]). First entry mirrors topic_tag. */
  tags?: string[];
  /** How many concepts are needed to answer (1–4; NEET-style). */
  conceptIndex?: 1 | 2 | 3 | 4;
  /** Descriptive / written-answer marks. */
  marks?: number;
  /** Blank answer lines on PDF for descriptive questions. */
  answerLines?: number;
  /** Estimated seconds to attempt (from bank `time_to_solve`; forge fills this). */
  timeToSolve?: number | null;
  /** Reviewer 1–5 quality rating (`question_bank_review_marks` or bank `quality_rating`). */
  qualityRating?: number | null;
  quality_rating?: number | null;
  /**
   * NCERT/chapter chunks that grounded this question at forge time
   * (`question_bank_neet.source_passages`). Null for bank picks / older rows.
   */
  sourcePassages?: QuestionSourcePassage[] | null;
}

export interface LayoutConfig {
  forcedBreaks: string[];
  showIntroPage: boolean;
  showChapterListOnCover: boolean;
  includeExplanations: boolean;
  groupBySubject: boolean;
  showDifficulty: boolean;
  viewMode?: 'scroll' | 'grid';
  figureSizes?: Record<string, 'small' | 'medium' | 'large'>;
  /** Active paper set code (A, B, C…) when previewing multi-set tests. */
  activeSetCode?: string;
  /** PDF columns — MCQ default 2; descriptive skill uses 1. */
  columnCount?: 1 | 2;
}

export interface TestVariant {
  id?: string;
  setCode: string;
  label: string;
  questionOrder: number[];
  shuffleSeed?: string;
  sortIndex: number;
}

export interface TestVariationsConfig {
  enabled: boolean;
  defaultSetCode: string;
  shuffleMode: 'within_section';
}

export interface QuizState {
  questions: Question[];
  status: 'idle' | 'loading' | 'generated' | 'error';
  topic: string;
  error?: string;
}

export interface BrandingConfig {
  name: string;
  logo: string | null;
  showOnTest: boolean;
  showOnOmr: boolean;
  showLogoWatermark: boolean;
  footerText: string;
  show_on_test?: boolean;
  show_on_omr?: boolean;
  show_logo_watermark?: boolean;
  footer_text?: string;
}

/** Sidebar / PDF identity until the user saves their own row in `branding_settings` (one row per account). */
export const DEFAULT_USER_BRAND_NAME = 'KiwiTeach';

export function defaultUserBrandingConfig(): BrandingConfig {
  return {
    name: DEFAULT_USER_BRAND_NAME,
    logo: null,
    showOnTest: true,
    showOnOmr: true,
    showLogoWatermark: false,
    footerText: '',
  };
}

export interface TypeDistribution {
  mcq: number;
  reasoning: number;
  matching: number;
  statements: number;
}

export interface SelectedChapter {
  id: string;
  name: string;
  subjectName: string;
  /** From `chapters.biology_branch`: distinguishes Botany vs Zoology when building papers (also set for Botany/Zoology subject rows). */
  biology_branch?: 'botany' | 'zoology' | null;
  className: string;
  count: number;
  figureCount: number;
  difficulty: 'Easy' | 'Medium' | 'Hard' | 'Global';
  source: 'ai' | 'db' | 'upload';
  content?: string;
  typeDistribution?: Record<string, number>;
  useManualCounts?: boolean;
  easyCount?: number;
  mediumCount?: number;
  hardCount?: number;
  useStyleMix?: boolean;
  styleCounts?: Record<string, number>;
  selectionMode?: 'count' | 'percent';
  isPending?: boolean;
  selectedFigures?: Record<number, number>; // Map of image index to desired frequency
  visualMode?: 'image' | 'text';
  /** Syllabus topic labels to include when useTopicFilter is on. Omit = all topics. */
  enabledTopics?: string[];
  /** Per-topic question quotas when useTopicFilter is on. */
  topicCounts?: Record<string, { count: number; enabled: boolean }>;
}

export interface MultiChapterAIOptions {
  topic: string;
  chapters: SelectedChapter[];
  useGlobalDifficulty: boolean;
  globalDifficultyMix: { easy: number; medium: number; hard: number };
  globalTypeMix: TypeDistribution;
  testDate?: string;
  questionType?: QuestionType;
  isNeet?: boolean;
  manualQuestions?: Question[];
  globalFigureCount?: number;
  totalQuestions?: number;
  useSmiles?: boolean;
  useAsIsFigures?: boolean;
  selectionMode?: 'auto' | 'manual';
  targetClassId?: string | null;
  /** Multiple org classes for assign / no-repeat (School Agent multi-select). */
  targetClassIds?: string[] | null;
  /** Org class id when "New test" was started from a class-filtered dashboard; used on Sync so `tests.class_ids` matches the class pill. */
  assignedOrgClassId?: string | null;
  /** Knowledge base used in Test Creator (for syllabus + topic exclusions). */
  knowledgeBaseId?: string | null;
  allowPastQuestions?: boolean;
  includeUsedQuestionIds?: string[];
  /** When true, only questions whose topic_tag is in each chapter's enabledTopics are eligible. */
  useTopicFilter?: boolean;
  /** Limit bank picks to repeater vs +1/+2 regular subsets (`question_bank_neet.student_batch`). */
  questionBankStudentBatch?: QuestionBankStudentBatchFilter;
  /** Only pick questions with concept_index ≤ this (1–4). */
  maxConceptIndex?: 1 | 2 | 3 | 4;
  /** Quotas for concept_index 1 / 2 / 3 (counts or %; normalized like difficulty mix). */
  globalConceptIndexMix?: { one: number; two: number; three: number };
}

export interface CreateTestOptions extends MultiChapterAIOptions {
  mode: 'multi-ai';
  totalQuestions: number;
}
