import type { PaperResultsResponse } from '@kiwiteach/shared';
import { ScanLine } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { t } from '../../i18n';
import { DARK_BUTTON, LIGHT_BUTTON, PAGE, PageHeader } from '../../workspace';
import { failureText } from '../review/errors';
import { readSheet } from './omr-read';
import { SCAN_ACCEPT, scanPages } from './scan-files';
import {
  needsLook,
  type ReviewSheet,
  type ScannedPage,
  toResultRows,
  toReviewSheets,
} from './scan-model';
import { ScanSheetCard } from './scan-sheet-card';
import { useSaveResults } from './use-paper-results';

type Failure = {
  name: string;
  error: 'marks_not_found' | 'low_contrast' | 'unsupported_pdf' | 'unreadable';
};

/**
 * Scanning filled sheets (the old OMR scanner): photos, scans or a scanned
 * PDF are read in the browser, nothing is uploaded but the answers. The
 * teacher checks what was read, fixes unclear or double marks, then saves.
 */
export function ScanReview({
  schoolId,
  data,
  onDone,
  back,
}: {
  schoolId: string;
  data: PaperResultsResponse;
  onDone: () => void;
  back: ReactNode;
}) {
  const [sheets, setSheets] = useState<ReviewSheet[]>([]);
  const [failures, setFailures] = useState<Failure[]>([]);
  const [progress, setProgress] = useState<{ done: number } | null>(null);
  const [onlyLook, setOnlyLook] = useState(false);
  const save = useSaveResults(schoolId, data.test.id);
  const count = data.test.questionCount;

  const read = async (files: File[]) => {
    save.reset();
    setProgress({ done: 0 });
    const pages: ScannedPage[] = [];
    const failed: Failure[] = [];
    let done = 0;
    for await (const page of scanPages(files)) {
      if ('error' in page) failed.push(page);
      else {
        const got = readSheet(page.gray, count);
        if (typeof got === 'string') failed.push({ name: page.name, error: got });
        else pages.push({ name: page.name, preview: page.preview, read: got });
      }
      done += 1;
      setProgress({ done });
      // Let the page paint between sheets.
      await new Promise((r) => setTimeout(r, 0));
    }
    setSheets((old) => [
      ...old,
      ...toReviewSheets(pages, count).map((s) => ({ ...s, id: crypto.randomUUID() })),
    ]);
    setFailures((old) => [...old, ...failed]);
    setProgress(null);
  };

  const reading = progress !== null;
  const toCheck = sheets.filter(needsLook).length;
  const rows = toResultRows(sheets);
  const shown = sheets.map((s, i) => ({ s, i })).filter(({ s }) => !onlyLook || needsLook(s));
  const done = save.data;

  return (
    <div className={PAGE}>
      <PageHeader
        title={t('omr.scanTitle', { name: data.test.name })}
        subtitle={t('omr.scanSubtitle')}
        actions={
          <>
            {back}
            <button type="button" className={LIGHT_BUTTON} onClick={onDone}>
              {t('review.cancel')}
            </button>
            <label className={`${LIGHT_BUTTON} relative cursor-pointer`}>
              <ScanLine aria-hidden="true" className="size-4" />
              {t('omr.addScans')}
              <input
                type="file"
                multiple
                accept={SCAN_ACCEPT}
                aria-label={t('omr.scanFiles')}
                disabled={reading}
                className="absolute inset-0 cursor-pointer opacity-0"
                onChange={(e) => {
                  const files = [...(e.target.files ?? [])];
                  e.target.value = '';
                  if (files.length) void read(files);
                }}
              />
            </label>
            <button
              type="button"
              className={DARK_BUTTON}
              disabled={reading || rows.length === 0 || save.isPending}
              onClick={() =>
                save.mutate({ source: 'scan', rows }, { onSuccess: () => setSheets([]) })
              }
            >
              {save.isPending ? t('omr.grading.busy') : t('omr.saveSheets', { count: rows.length })}
            </button>
          </>
        }
      />
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        <div className="mx-auto grid w-full max-w-6xl gap-3">
          <p className="rounded-md border border-kiwi-border bg-kiwi-surface px-3 py-2 text-kiwi-muted text-sm">
            {t('omr.scanHelp')}
          </p>
          {reading && (
            <p role="status" className="text-sm">
              {t('omr.reading', { done: progress.done })}
            </p>
          )}
          {done && (
            <div
              role="status"
              className="rounded-md border border-brand-500/40 bg-brand-500/10 px-3 py-2 text-sm"
            >
              <p className="font-semibold">{t('omr.saved', { count: done.saved })}</p>
              <p className="text-xs">
                {t('omr.savedDetail', { matched: done.matched, unmatched: done.unmatched })}
              </p>
              <button
                type="button"
                className="mt-1 text-brand-600 text-xs hover:underline"
                onClick={onDone}
              >
                {t('omr.seeResults')}
              </button>
            </div>
          )}
          {save.error && (
            <p role="alert" className="text-kiwi-danger text-sm">
              {failureText(save.error)}
            </p>
          )}
          {failures.length > 0 && (
            <ul className="rounded-md border border-kiwi-danger/40 bg-kiwi-danger/5 px-3 py-2 text-sm">
              {failures.map((f, i) => (
                <li key={`${f.name}-${i}`}>
                  <span className="font-medium">{f.name}</span>: {t(`omr.fail.${f.error}`)}
                </li>
              ))}
            </ul>
          )}
          {sheets.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span>{t('omr.readCount', { count: sheets.length, check: toCheck })}</span>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={onlyLook}
                  onChange={(e) => setOnlyLook(e.target.checked)}
                />
                {t('omr.onlyCheck')}
              </label>
            </div>
          )}
          {shown.map(({ s, i }) => (
            <ScanSheetCard
              key={s.id}
              sheet={s}
              index={i}
              disabled={reading || save.isPending}
              onChange={(next) => setSheets((old) => old.map((x) => (x.id === s.id ? next : x)))}
              onRemove={() => setSheets((old) => old.filter((x) => x.id !== s.id))}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
