import type { Generated } from 'kysely';

/** Figures copied from outside websites (migration 0089): the ones that could not be. */

export type FigureImportSource = 'bank' | 'pyq' | 'reference' | 'chapter';
export type FigureImportReason =
  | 'http_error'
  | 'not_image'
  | 'too_big'
  | 'blocked'
  | 'unreachable'
  | 'not_https'
  | 'redirects';

export interface FigureImportIssuesTable {
  id: string;
  source: FigureImportSource;
  row_id: string;
  field: string;
  url: string;
  host: string;
  reason: FigureImportReason;
  detail: string | null;
  created_at: Generated<number>;
  updated_at: Generated<number>;
}

export interface FiguresDB {
  figure_import_issues: FigureImportIssuesTable;
}

export const FIGURES_COLUMNS = {
  figure_import_issues: [
    'id',
    'source',
    'row_id',
    'field',
    'url',
    'host',
    'reason',
    'detail',
    'created_at',
    'updated_at',
  ],
} as const;
