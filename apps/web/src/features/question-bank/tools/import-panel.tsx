import { type ImportRow, routes } from '@kiwiteach/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { t } from '../../../i18n';
import { api } from '../../../lib/api';
import { DARK_BUTTON, LIGHT_BUTTON, Panel } from '../../../workspace';
import { failureText } from '../../review/errors';
import { SELECT } from '../chapter-picker';
import { checkDrafts, importChunks, stemHashes, templateCsv } from './check';
import type { Draft } from './draft';
import { ImportPreview } from './import-preview';
import { IMPORT_ACCEPT, type ImportFormat, readImportFile, readPastedText } from './read-file';
import { useSyllabus } from './use-content';

interface Loaded {
  name: string;
  format: ImportFormat;
  drafts: Draft[];
  existing: Set<string>;
}

type Progress = { done: number; total: number; inserted: number; skipped: number };

/** Stem hashes the collection already has, asked 500 at a time. */
async function existingIn(kbId: string, hashes: string[]): Promise<Set<string>> {
  const found = new Set<string>();
  for (let i = 0; i < hashes.length; i += 500) {
    const { existing } = await api(routes.contentImportCheck, {
      body: { kbId, hashes: hashes.slice(i, i + 500) },
    });
    for (const h of existing) found.add(h);
  }
  return found;
}

function downloadTemplate() {
  const url = URL.createObjectURL(new Blob([templateCsv()], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'kiwiteach-question-import.csv';
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Bulk import into a collection: read a file (or pasted text), preview every
 * question with its problems, then send the good ones in chunks. Imported
 * questions have no review yet, so they join the review queue.
 */
export function ImportPanel({ kbId }: { kbId: string }) {
  const syllabus = useSyllabus(kbId);
  const client = useQueryClient();
  const [fallback, setFallback] = useState('');
  const [paste, setPaste] = useState('');
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [reading, setReading] = useState(false);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState<string | null>(null);

  const chapters = syllabus.data?.chapters ?? [];
  const checked = useMemo(
    () => (loaded ? checkDrafts(loaded.drafts, chapters, fallback || null, loaded.existing) : []),
    [loaded, chapters, fallback],
  );
  const ready = checked.flatMap((c) => (c.row ? [c.row] : []));

  async function load(
    name: string,
    read: () => Promise<{ format: ImportFormat; drafts: Draft[] }>,
  ) {
    setReading(true);
    setError(null);
    setProgress(null);
    try {
      const { format, drafts } = await read();
      if (drafts.length === 0) throw new Error('empty');
      const existing = await existingIn(kbId, stemHashes(drafts));
      setLoaded({ name, format, drafts, existing });
    } catch (err) {
      setLoaded(null);
      setError(
        err instanceof Error && err.message === 'empty'
          ? t('content.import.empty')
          : (failureText(err) ?? t('content.import.unreadable')),
      );
    } finally {
      setReading(false);
    }
  }

  async function commit(rows: ImportRow[], format: ImportFormat) {
    const chunks = importChunks(rows);
    const state: Progress = { done: 0, total: rows.length, inserted: 0, skipped: 0 };
    setProgress({ ...state });
    setError(null);
    try {
      for (const part of chunks) {
        const res = await api(routes.contentImport, { body: { kbId, format, rows: part } });
        state.done += part.length;
        state.inserted += res.inserted;
        state.skipped += res.skippedDuplicates;
        setProgress({ ...state });
      }
      setLoaded(null);
      setPaste('');
    } catch (err) {
      setError(failureText(err));
    } finally {
      void client.invalidateQueries({ queryKey: ['content-syllabus'] });
    }
  }

  const busy = reading || (progress !== null && progress.done < progress.total && !error);

  return (
    <div className="grid gap-4">
      <Panel title={t('content.import.title')}>
        <div className="grid gap-3 p-3 text-sm">
          <p className="text-kiwi-muted text-xs">{t('content.import.formats')}</p>
          <div className="flex flex-wrap items-center gap-2">
            <label className={`${DARK_BUTTON} cursor-pointer`}>
              {t('content.import.chooseFile')}
              <input
                type="file"
                accept={IMPORT_ACCEPT}
                className="sr-only"
                aria-label={t('content.import.file')}
                disabled={busy}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) void load(file.name, () => readImportFile(file));
                }}
              />
            </label>
            <button type="button" className={LIGHT_BUTTON} onClick={downloadTemplate}>
              {t('content.import.template')}
            </button>
            <label className="ml-auto flex items-center gap-2 text-kiwi-muted text-xs">
              {t('content.import.defaultChapter')}
              <select
                className={`${SELECT} w-auto max-w-[16rem]`}
                value={fallback}
                onChange={(e) => setFallback(e.target.value)}
              >
                <option value="">{t('content.import.chapterFromFile')}</option>
                {chapters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {[c.subjectName, c.name].filter(Boolean).join(' · ')}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <details>
            <summary className="cursor-pointer text-kiwi-text-2 text-xs">
              {t('content.import.pasteInstead')}
            </summary>
            <div className="mt-2 grid gap-2">
              <textarea
                aria-label={t('content.import.paste')}
                rows={6}
                value={paste}
                onChange={(e) => setPaste(e.target.value)}
                placeholder={t('content.import.pastePlaceholder')}
                className="rounded-md border border-kiwi-border bg-kiwi-surface p-2 font-mono text-xs"
              />
              <button
                type="button"
                className={`${LIGHT_BUTTON} justify-self-start`}
                disabled={busy || !paste.trim()}
                onClick={() =>
                  void load(t('content.import.pasted'), async () => readPastedText(paste))
                }
              >
                {t('content.import.readPaste')}
              </button>
            </div>
          </details>
          {reading && <p className="text-kiwi-muted text-xs">{t('content.import.reading')}</p>}
          {error && (
            <p role="alert" className="text-rose-600 text-sm">
              {error}
            </p>
          )}
          {progress && (
            <p role="status" className="text-sm">
              {progress.done < progress.total
                ? t('content.import.progress', { done: progress.done, total: progress.total })
                : t('content.import.done', {
                    inserted: progress.inserted,
                    skipped: progress.skipped,
                  })}
            </p>
          )}
        </div>
      </Panel>
      {loaded && (
        <ImportPreview
          name={loaded.name}
          checked={checked}
          chapters={chapters}
          busy={busy}
          onImport={() => void commit(ready, loaded.format)}
          onCancel={() => setLoaded(null)}
        />
      )}
    </div>
  );
}
