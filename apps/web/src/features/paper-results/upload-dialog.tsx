import type { PaperResultsResponse } from '@kiwiteach/shared';
import { FileUp } from 'lucide-react';
import { useRef, useState } from 'react';
import { type MessageKey, t } from '../../i18n';
import { DARK_BUTTON, LIGHT_BUTTON } from '../../workspace';
import { failureText } from '../review/errors';
import { Modal } from '../students/modal';
import { type ParsedResponses, ResponsesFileError, readResponsesFile } from './responses-file';
import { useSaveResults } from './use-paper-results';

/**
 * The old "Upload OMR CSV" dialog: a spreadsheet of roll numbers, sets and
 * answers is read in the browser, shown, then graded and saved.
 */
export function UploadDialog({
  schoolId,
  data,
  onClose,
}: {
  schoolId: string;
  data: PaperResultsResponse;
  onClose: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<{ name: string; parsed: ParsedResponses } | null>(null);
  const [readError, setReadError] = useState<string | null>(null);
  const save = useSaveResults(schoolId, data.test.id);

  const choose = async (f: File) => {
    setReadError(null);
    save.reset();
    try {
      setFile({ name: f.name, parsed: await readResponsesFile(f) });
    } catch (err) {
      setFile(null);
      setReadError(
        err instanceof ResponsesFileError
          ? t(`omr.file.${err.message}` as MessageKey)
          : t('omr.file.unreadable'),
      );
    }
  };

  const done = save.data;
  return (
    <Modal label={t('omr.uploadSheet')} onClose={onClose}>
      <div className="grid gap-4 p-5">
        <div>
          <h2 className="font-semibold text-[17px]">{t('omr.uploadSheet')}</h2>
          <p className="text-kiwi-muted text-sm">{data.test.name}</p>
        </div>
        <div className="rounded-md border border-kiwi-border bg-kiwi-surface-muted px-3 py-2 text-[13px] text-kiwi-muted">
          {t('omr.fileHelp', { count: data.test.questionCount })}
        </div>
        <label className="relative flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-brand-500/50 border-dashed px-4 py-8 text-center hover:border-brand-500">
          <FileUp aria-hidden="true" className="size-8 text-brand-600" />
          <span className="mt-2 font-semibold text-sm">{t('omr.chooseFile')}</span>
          <span className="text-kiwi-muted text-xs">{t('omr.fileTypes')}</span>
          <input
            ref={input}
            type="file"
            accept=".csv,.tsv,.xlsx,text/csv"
            aria-label={t('omr.responsesFile')}
            className="absolute inset-0 cursor-pointer opacity-0"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void choose(f);
              e.target.value = '';
            }}
          />
        </label>
        {readError && (
          <p role="alert" className="text-kiwi-danger text-sm">
            {readError}
          </p>
        )}
        {file && !done && (
          <div className="grid gap-1 text-sm">
            <p>{t('omr.fileRead', { name: file.name, count: file.parsed.rows.length })}</p>
            {file.parsed.problems.length > 0 && (
              <ul className="list-disc pl-5 text-kiwi-muted text-xs">
                {file.parsed.problems.slice(0, 10).map((p) => (
                  <li key={p.line}>
                    {t('omr.problemLine', { line: p.line })} {t(`omr.problem.${p.reason}`)}
                  </li>
                ))}
              </ul>
            )}
          </div>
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
            {done.errors.slice(0, 10).map((e) => (
              <p key={e.row} className="text-kiwi-danger text-xs">
                {t('omr.rowError', { row: e.row })} {t(`error.${e.code}`)}
              </p>
            ))}
          </div>
        )}
        {save.error && (
          <p role="alert" className="text-kiwi-danger text-sm">
            {failureText(save.error)}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" className={LIGHT_BUTTON} onClick={onClose}>
            {done ? t('omr.close') : t('review.cancel')}
          </button>
          {!done && (
            <button
              type="button"
              className={DARK_BUTTON}
              disabled={!file || file.parsed.rows.length === 0 || save.isPending}
              onClick={() => file && save.mutate({ source: 'csv', rows: file.parsed.rows })}
            >
              {save.isPending ? t('omr.grading.busy') : t('omr.gradeSave')}
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
