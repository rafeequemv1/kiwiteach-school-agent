import type { Generated } from 'kysely';
import { PAPER_RESULTS_COLUMNS, type PaperResultsDB } from './schema-paper-results';

/** Printing class tests (migration 0024): school paper settings, test layouts, paper sets. */

export interface SchoolPaperSettingsTable {
  school_id: string;
  /** JSON, PaperBranding in the shared contract. */
  branding: string;
  /** JSON, PaperLayout; null until the school saves a default. */
  defaults: string | null;
  updated_at: Generated<number>;
}

export interface ClassTestLayoutsTable {
  test_id: string;
  school_id: string;
  /** JSON, PaperLayout. */
  layout: string;
  updated_at: Generated<number>;
}

export interface ClassTestVariantsTable {
  test_id: string;
  school_id: string;
  set_code: 'A' | 'B' | 'C' | 'D';
  shuffle_options: 0 | 1;
  /** JSON array of question ids. */
  question_order: string;
  /** JSON object: question id -> option order. */
  option_orders: string;
  created_at: Generated<number>;
}

/** With the OMR results of printed tests (schema-paper-results.ts). */
export interface PaperPrintDB extends PaperResultsDB {
  school_paper_settings: SchoolPaperSettingsTable;
  class_test_layouts: ClassTestLayoutsTable;
  class_test_variants: ClassTestVariantsTable;
}

export const PAPER_PRINT_COLUMNS = {
  ...PAPER_RESULTS_COLUMNS,
  school_paper_settings: ['school_id', 'branding', 'defaults', 'updated_at'],
  class_test_layouts: ['test_id', 'school_id', 'layout', 'updated_at'],
  class_test_variants: [
    'test_id',
    'school_id',
    'set_code',
    'shuffle_options',
    'question_order',
    'option_orders',
    'created_at',
  ],
} as const;
