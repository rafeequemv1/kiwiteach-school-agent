import { type QuestionTableRow, routes } from '@kiwiteach/shared';
import { ImageDown, Network, Printer } from 'lucide-react';
import { useDeferredValue, useState } from 'react';
import { t } from '../../../i18n';
import { api } from '../../../lib/api';
import { QuietButton } from '../../../ui';
import { BankMapView } from '../../bank-map/bank-map-view';
import { SELECT } from '../../question-bank/chapter-picker';
import { FigureImportPanel } from './figure-import-panel';
import { QuestionEditorDialog } from './question-editor';
import { QuestionViewDialog } from './question-view';
import { type FilterState, NO_FILTERS, TableFilters } from './table-filters';
import { TablePrintDialog } from './table-print';
import { TableRows } from './table-rows';
import { type TableFilters as Query, useQuestionTable } from './use-question-table';

const SIZES = [25, 50, 100] as const;
// The old QDB toolbar buttons.
const TOOL =
  'inline-flex h-7 shrink-0 items-center gap-1 rounded border border-kiwi-border bg-kiwi-surface px-2 text-[11px] text-kiwi-text hover:bg-kiwi-hover disabled:opacity-50';

/**
 * The questions of one bank inside Admin > Question DB: browse them page by page, filter by what they lack (no
 * explanation, difficulty, topic, chapter, figure…), view, edit, print or
 * save as PDF.
 */
export function AdminQuestionTable({
  collectionId,
  chapterId = '',
}: {
  collectionId: string;
  /** Start on this chapter. */
  chapterId?: string;
}) {
  const [filters, setFilters] = useState<FilterState>({ ...NO_FILTERS, collectionId, chapterId });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<(typeof SIZES)[number]>(25);
  const [viewing, setViewing] = useState<QuestionTableRow | null>(null);
  const [editing, setEditing] = useState<QuestionTableRow | null>(null);
  const [printing, setPrinting] = useState(false);
  const [panel, setPanel] = useState<'map' | 'figures' | null>(null);
  const toggle = (p: 'map' | 'figures') => setPanel((cur) => (cur === p ? null : p));
  // A broken figure's question opens in the editor (loaded by id).
  const editById = (questionId: string) =>
    void api(routes.questionTableRow, { params: { questionId } })
      .then((res) => setEditing(res.row))
      .catch(() => undefined);
  const words = useDeferredValue(filters.search.trim());
  const orphans = filters.gaps.includes('chapter');
  const query: Query | null =
    orphans || filters.collectionId
      ? {
          ...(!orphans && { collectionId: filters.collectionId }),
          ...(!orphans && filters.chapterId && { chapterId: filters.chapterId }),
          ...(!orphans && filters.subject && { subject: filters.subject }),
          ...(filters.difficulty && { difficulty: filters.difficulty as 'Easy' }),
          ...(filters.kind && { kind: filters.kind as 'mcq' }),
          ...(filters.visual && { visual: filters.visual as 'text' }),
          ...(words.length >= 2 && { q: words }),
          ...(filters.gaps.length > 0 && { gaps: filters.gaps.join(',') }),
          ...(filters.retired && { retired: 'true' }),
          page,
          pageSize,
        }
      : null;
  const table = useQuestionTable(query);
  const total = table.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const rows = table.data?.rows ?? [];

  return (
    <div className="grid gap-4">
      <TableFilters
        value={filters}
        onChange={(patch) => {
          setFilters((f) => ({ ...f, ...patch }));
          setPage(1);
        }}
      />
      <div className="flex flex-wrap items-center gap-2">
        <p className="mr-auto text-[11px] text-kiwi-muted" aria-live="polite">
          {query ? t('qtable.total', { count: total }) : t('qtable.choose')}
        </p>
        <button
          type="button"
          className={TOOL}
          disabled={rows.length === 0}
          onClick={() => setPrinting(true)}
        >
          <Printer aria-hidden="true" className="size-3.5" />
          {t('qtable.print')}
        </button>
        <button
          type="button"
          className={TOOL}
          aria-expanded={panel === 'map'}
          onClick={() => toggle('map')}
        >
          <Network aria-hidden="true" className="size-3.5" />
          {t('bankMap.open')}
        </button>
        <button
          type="button"
          className={TOOL}
          aria-expanded={panel === 'figures'}
          onClick={() => toggle('figures')}
        >
          <ImageDown aria-hidden="true" className="size-3.5" />
          {t('figimport.open')}
        </button>
      </div>
      {panel === 'map' && (
        <BankMapView
          key={filters.collectionId}
          scope={{ admin: true }}
          {...(filters.collectionId && { collectionId: filters.collectionId })}
          onOpenChapter={(id) => {
            setFilters((f) => ({ ...f, chapterId: id, subject: '' }));
            setPage(1);
            setPanel(null);
          }}
        />
      )}
      {panel === 'figures' && <FigureImportPanel onEditQuestion={editById} />}
      {table.isError && (
        <p role="alert" className="text-rose-600 text-sm">
          {t('qtable.loadFailed')}
        </p>
      )}
      {query && (
        <TableRows
          rows={rows}
          offset={(page - 1) * pageSize}
          loading={table.isFetching}
          onView={setViewing}
          onEdit={setEditing}
        />
      )}
      {query && total > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <QuietButton disabled={page <= 1} onClick={() => setPage(page - 1)}>
            {t('own.prev')}
          </QuietButton>
          <span className="flex items-center gap-2 text-kiwi-muted">
            {t('qtable.page', { page, pages })}
            <select
              aria-label={t('qtable.pageSize')}
              className={`${SELECT} w-auto`}
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value) as (typeof SIZES)[number]);
                setPage(1);
              }}
            >
              {SIZES.map((s) => (
                <option key={s} value={s}>
                  {t('qtable.perPage', { count: s })}
                </option>
              ))}
            </select>
          </span>
          <QuietButton disabled={page >= pages} onClick={() => setPage(page + 1)}>
            {t('own.next')}
          </QuietButton>
        </div>
      )}
      {viewing && (
        <QuestionViewDialog
          row={viewing}
          onClose={() => setViewing(null)}
          onEdit={() => {
            setEditing(viewing);
            setViewing(null);
          }}
        />
      )}
      {editing && (
        <QuestionEditorDialog
          row={editing}
          collectionId={filters.collectionId || null}
          onClose={() => setEditing(null)}
        />
      )}
      {printing && <TablePrintDialog rows={rows} onClose={() => setPrinting(false)} />}
    </div>
  );
}
