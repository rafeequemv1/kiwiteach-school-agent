import type { RefImportFormat } from '@kiwiteach/shared';
import { useState } from 'react';
import type * as z from 'zod';
import { t } from '../../../i18n';
import { DARK_BUTTON, LIGHT_BUTTON } from '../../../workspace';
import { failureText } from '../../review/errors';
import { SELECT } from '../chapter-picker';
import { MathText } from '../math';
import { ChapterField } from './chapter-field';
import { paperFromName, REF_ACCEPT, type RefPreview, readRefFile, refRows } from './ref-parse';
import { useRefImport } from './use-references';

type Format = z.infer<typeof RefImportFormat>;
const BOX =
  'rounded-md border border-kiwi-border bg-kiwi-surface px-2 py-1.5 font-normal text-kiwi-text text-sm';
const LABEL = 'grid gap-1 font-medium text-kiwi-muted text-xs';

/**
 * Importing a source paper into the reference bank (the old Reference bank
 * import, Mathpix HTML and paper source HTML panels), without AI: read the
 * file in the browser, check the preview, then save.
 */
export function RefImport({ onDone }: { onDone: () => void }) {
  const save = useRefImport();
  const [htmlKind, setHtmlKind] = useState<'mathpix-html' | 'paper-html'>('mathpix-html');
  const [source, setSource] = useState<{ name: string; format: Format; rows: RefPreview[] } | null>(
    null,
  );
  const [paste, setPaste] = useState('');
  const [paper, setPaper] = useState({ exam: '', year: '', paperCode: '', subjectName: '' });
  const [chapterId, setChapterId] = useState('');
  const [progress, setProgress] = useState<string | null>(null);
  const [readError, setReadError] = useState(false);

  async function pick(file: File | undefined) {
    if (!file) return;
    setReadError(false);
    try {
      const { format, text } = await readRefFile(file, htmlKind);
      const guess = paperFromName(file.name);
      setPaper((p) => ({
        ...p,
        exam: p.exam || guess.exam,
        year: p.year || (guess.year ? String(guess.year) : ''),
      }));
      setSource({ name: file.name, format, rows: refRows(text) });
    } catch {
      setReadError(true);
    }
  }

  const rows = source?.rows ?? [];
  const ready = rows.flatMap((r) => (r.row ? [r.row] : []));
  const year = /^\d{4}$/.test(paper.year) ? Number(paper.year) : null;

  function submit() {
    if (!source || ready.length === 0) return;
    save.mutate(
      {
        input: {
          format: source.format,
          sourceName: source.name.slice(0, 200),
          paper: { ...paper, year, chapterId: chapterId || null },
          rows: ready,
        },
        onProgress: (done, total) => setProgress(t('refs.import.progress', { done, total })),
      },
      {
        onSuccess: (res) => {
          setProgress(
            t('refs.import.done', { inserted: res.inserted, skipped: res.skippedDuplicates }),
          );
          setSource(null);
        },
      },
    );
  }

  const field = (key: keyof typeof paper, label: string) => (
    <label className={LABEL}>
      {label}
      <input
        className={BOX}
        value={paper[key]}
        onChange={(e) => setPaper((p) => ({ ...p, [key]: e.target.value }))}
      />
    </label>
  );

  return (
    <div className="grid gap-4">
      <p className="text-kiwi-muted text-sm">{t('refs.import.about')}</p>
      <div className="flex flex-wrap items-end gap-3">
        <label className={LABEL}>
          {t('refs.import.htmlKind')}
          <select
            className={`${SELECT} w-auto`}
            value={htmlKind}
            onChange={(e) => setHtmlKind(e.target.value as typeof htmlKind)}
          >
            <option value="mathpix-html">{t('refs.format.mathpix-html')}</option>
            <option value="paper-html">{t('refs.format.paper-html')}</option>
          </select>
        </label>
        <label className={LABEL}>
          {t('refs.import.file')}
          <input
            type="file"
            accept={REF_ACCEPT}
            className="text-sm"
            onChange={(e) => void pick(e.target.files?.[0])}
          />
        </label>
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer text-kiwi-muted">{t('refs.import.paste')}</summary>
        <textarea
          aria-label={t('refs.import.paste')}
          className={`${BOX} mt-2 min-h-32 w-full`}
          value={paste}
          onChange={(e) => setPaste(e.target.value)}
        />
        <button
          type="button"
          className={`${LIGHT_BUTTON} mt-2`}
          disabled={!paste.trim()}
          onClick={() => setSource({ name: '', format: 'text', rows: refRows(paste) })}
        >
          {t('refs.import.read')}
        </button>
      </details>
      {readError && <p className="text-rose-600 text-sm">{t('refs.import.unreadable')}</p>}
      <div className="grid gap-3 sm:grid-cols-4">
        {field('exam', t('refs.exam'))}
        {field('year', t('refs.year'))}
        {field('paperCode', t('refs.paperCode'))}
        {field('subjectName', t('refs.subject'))}
      </div>
      <div className="grid gap-1 text-kiwi-muted text-xs">
        {t('refs.import.chapter')}
        <ChapterField
          kbId={null}
          value={chapterId}
          onChange={setChapterId}
          noneLabel={t('refs.noChapter')}
        />
      </div>
      {source && (
        <>
          <p className="text-sm">
            {t('refs.import.summary', { total: rows.length, ready: ready.length })}
          </p>
          <ol className="grid max-h-[28rem] gap-2 overflow-y-auto">
            {rows.map((r, i) => (
              <li
                key={`${r.line}-${i}`}
                className={`grid gap-1 rounded-md border p-2 text-sm ${
                  r.row ? 'border-kiwi-border' : 'border-rose-300 opacity-60'
                }`}
              >
                <span className="flex flex-wrap gap-2 text-kiwi-muted text-xs">
                  {r.line}
                  {r.flags.map((f) => (
                    <span key={f} className="rounded bg-kiwi-hover px-1.5">
                      {t(`refs.flag.${f}`)}
                    </span>
                  ))}
                </span>
                {r.row && <MathText text={r.row.questionText} />}
              </li>
            ))}
          </ol>
        </>
      )}
      {(save.error || progress) && (
        <p role="status" className={save.error ? 'text-rose-600 text-sm' : 'text-sm'}>
          {failureText(save.error) ?? progress}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          className={DARK_BUTTON}
          disabled={ready.length === 0 || save.isPending}
          onClick={submit}
        >
          {t('refs.import.save', { count: ready.length })}
        </button>
        <button type="button" className={LIGHT_BUTTON} onClick={onDone}>
          {t('refs.import.back')}
        </button>
      </div>
    </div>
  );
}
