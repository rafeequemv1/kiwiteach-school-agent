import type { Generated } from 'kysely';

/** Class test folders, classes and exam blueprints (migrations 0020, 0021). */

export type ClassTestStatus = 'draft' | 'ready' | 'scheduled' | 'done';

export interface ClassTestFoldersTable {
  id: string;
  school_id: string;
  parent_id: string | null;
  name: string;
  created_by: string;
  created_at: Generated<number>;
}

export interface ClassTestClassesTable {
  test_id: string;
  class_id: string;
  school_id: string;
}

export interface ExamBlueprintsTable {
  id: string;
  name: string;
  description: string | null;
  /** JSON, checked by the API (BlueprintSpec). */
  spec: string;
  sort_order: Generated<number>;
  updated_by: string | null;
  created_at: Generated<number>;
  updated_at: Generated<number>;
}

export interface ClassTestWorkflowDB {
  class_test_folders: ClassTestFoldersTable;
  class_test_classes: ClassTestClassesTable;
  exam_blueprints: ExamBlueprintsTable;
}

export const CLASS_TEST_WORKFLOW_COLUMNS = {
  class_test_folders: ['id', 'school_id', 'parent_id', 'name', 'created_by', 'created_at'],
  class_test_classes: ['test_id', 'class_id', 'school_id'],
  exam_blueprints: [
    'id',
    'name',
    'description',
    'spec',
    'sort_order',
    'updated_by',
    'created_at',
    'updated_at',
  ],
} as const;
