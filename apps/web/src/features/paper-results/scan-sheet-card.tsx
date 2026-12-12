import { SET_CODES, type SetCode } from '@kiwiteach/shared';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { t } from '../../i18n';
import { SELECT } from '../question-bank/chapter-picker';
import { needsLook, type ReviewSheet } from './scan-model';

const MARKS = ['A', 'B', 'C', 'D', '-', '*'] as const;
const markLabel = (m: string) =>
  m === '-' ? t('omr.mark.blank') : m === '*' ? t('omr.mark.double') : m;

/**
 * One scanned sheet on the review screen: the scan beside what was read.
 * Unclear roll numbers, sets and questions are marked for the teacher;
 * every answer can be changed.
 */
export function ScanSheetCard({
  sheet,
  index,
  onChange,
  onRemove,
  disabled,
}: {
  sheet: ReviewSheet;
  index: number;
  onChange: (next: ReviewSheet) => void;
  onRemove: () => void;
  disabled: boolean;
}) {
  const [all, setAll] = useState(false);
  const look = needsLook(sheet);
  const shown = all
    ? [...sheet.answers].map((_, i) => i)
    : sheet.flagged.filter((i) => i < sheet.answers.length);
  const setMark = (i: number, mark: string) =>
    onChange({
      ...sheet,
      answers: sheet.answers.slice(0, i) + mark + sheet.answers.slice(i + 1),
      flagged: sheet.flagged.filter((f) => f !== i),
    });
  const label = t('omr.sheetN', { n: index + 1 });
  return (
    <article
      aria-label={label}
      className={`grid gap-3 rounded-md border bg-kiwi-surface p-3 shadow-sm md:grid-cols-[minmax(0,14rem)_minmax(0,1fr)] ${look ? 'border-amber-400' : 'border-kiwi-border'}`}
    >
      <div className="grid content-start gap-1">
        {sheet.previews.map((src, i) => (
          <img
            key={sheet.names[i]}
            src={src}
            alt={t('omr.scanOf', { name: sheet.names[i] ?? '' })}
            className="max-h-80 w-full rounded border border-kiwi-border object-contain"
          />
        ))}
        <p className="truncate text-kiwi-muted text-xs">{sheet.names.join(', ')}</p>
      </div>
      <div className="grid content-start gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <h3 className="mr-auto font-semibold text-sm">
            {label}
            {look && (
              <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 font-medium text-[11px] text-amber-900 dark:bg-amber-900/50 dark:text-amber-100">
                {t('omr.check')}
              </span>
            )}
          </h3>
          <label className="grid gap-1 text-kiwi-muted text-xs">
            {t('omr.col.roll')}
            <input
              className={`h-8 w-32 rounded-md border bg-kiwi-surface px-2 text-sm ${sheet.rollFlagged || !sheet.rollNumber ? 'border-amber-400' : 'border-kiwi-border'}`}
              value={sheet.rollNumber}
              disabled={disabled}
              onChange={(e) =>
                onChange({ ...sheet, rollNumber: e.target.value.trim(), rollFlagged: false })
              }
            />
          </label>
          <label className="grid gap-1 text-kiwi-muted text-xs">
            {t('omr.col.set')}
            <select
              className={`${SELECT} ${sheet.setFlagged ? 'border-amber-400' : ''}`}
              value={sheet.setCode ?? ''}
              disabled={disabled}
              onChange={(e) =>
                onChange({
                  ...sheet,
                  setCode: (e.target.value || null) as SetCode | null,
                  setFlagged: false,
                })
              }
            >
              <option value="">{t('omr.noSet')}</option>
              {SET_CODES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="rounded p-2 text-kiwi-faint hover:bg-kiwi-hover hover:text-kiwi-danger"
            aria-label={t('omr.removeSheet', { n: index + 1 })}
            disabled={disabled}
            onClick={onRemove}
          >
            <Trash2 aria-hidden="true" className="size-4" />
          </button>
        </div>
        <p className="break-all font-mono text-kiwi-muted text-xs">{sheet.answers}</p>
        {shown.length > 0 && (
          <ol className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-1.5">
            {shown.map((i) => (
              <li key={i}>
                <label
                  className={`flex items-center gap-1.5 rounded px-1.5 py-1 text-xs tabular-nums ${sheet.flagged.includes(i) ? 'bg-amber-100 text-amber-950 dark:bg-amber-900/50 dark:text-amber-50' : ''}`}
                >
                  <span className="w-7 text-right font-semibold">{i + 1}</span>
                  <select
                    className="h-7 rounded border border-kiwi-border bg-kiwi-surface px-1 text-xs"
                    value={sheet.answers[i] ?? '-'}
                    disabled={disabled}
                    aria-label={t('omr.answerFor', { n: i + 1 })}
                    onChange={(e) => setMark(i, e.target.value)}
                  >
                    {MARKS.map((m) => (
                      <option key={m} value={m}>
                        {markLabel(m)}
                      </option>
                    ))}
                  </select>
                </label>
              </li>
            ))}
          </ol>
        )}
        <button
          type="button"
          className="justify-self-start text-brand-600 text-xs hover:underline"
          onClick={() => setAll((v) => !v)}
        >
          {all ? t('omr.showFlagged') : t('omr.editAll')}
        </button>
      </div>
    </article>
  );
}
