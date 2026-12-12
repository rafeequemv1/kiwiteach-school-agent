import { useEffect, useRef, useState } from 'react';
import { type MessageKey, t } from '../../i18n';
import { Button, Field, QuietButton } from '../../ui';
import { PER_SHEET } from '../paper-results/omr-geometry';
import type { Gray } from '../paper-results/omr-image';
import { readSheet, type SheetRead, sheetMap } from '../paper-results/omr-read';
import { drawSheet, placed } from '../paper-results/omr-synthetic';
import { SCAN_ACCEPT, scanPages } from '../paper-results/scan-files';
import { Panel } from './lab-ui';
import { drawOverlay } from './omr-overlay';

/**
 * Admin → OMR lab: the printed-test OMR reader (decision 0020), which runs
 * entirely in the browser, on one uploaded sheet or a drawn test sheet,
 * with what it found drawn over the image. Nothing is uploaded or saved.
 */

type Outcome = {
  name: string;
  gray: Gray;
  map: number[] | null;
  read: SheetRead | null;
  failure: string | null;
};

const LETTERS = 'ABCD';
/** Stands in for an image when a file could not be read. */
const BLANK: Gray = { width: 1, height: 1, data: new Uint8Array([255]) };

function testSheet(questionCount: number): Gray {
  const W = 1300;
  const H = 1800;
  const answers = Array.from({ length: questionCount }, (_, i) =>
    i % 11 === 10 ? '-' : i % 17 === 16 ? '*' : (LETTERS[(i * 7) % 4] ?? 'A'),
  ).join('');
  return drawSheet(W, H, placed(W, H, 6.2, 2.5), {
    questionCount,
    answers,
    roll: '20261234',
    setCode: 'B',
    smudges: [3, 8],
  });
}

function readGray(name: string, gray: Gray, questionCount: number): Outcome {
  const map = sheetMap(gray);
  const out = readSheet(gray, questionCount);
  return typeof out === 'string'
    ? { name, gray, map, read: null, failure: out }
    : { name, gray, map, read: out, failure: null };
}

export function OmrLab() {
  const [count, setCount] = useState(50);
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const file = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (outcome && canvas.current) {
      drawOverlay(canvas.current, outcome.gray, outcome.map, outcome.read, count);
    }
  }, [outcome, count]);

  const questions = Math.min(400, Math.max(1, count || 1));

  async function upload(files: FileList | null) {
    const first = files?.[0];
    if (!first) return;
    setBusy(true);
    try {
      // The first page only: this is a bench for one sheet at a time.
      for await (const page of scanPages([first])) {
        setOutcome(
          'error' in page
            ? { name: page.name, gray: BLANK, map: null, read: null, failure: page.error }
            : readGray(page.name, page.gray, questions),
        );
        break;
      }
    } finally {
      setBusy(false);
      if (file.current) file.current.value = '';
    }
  }

  function synthetic() {
    setBusy(true);
    // Give the button a frame to show it is busy; drawing takes a moment.
    setTimeout(() => {
      setOutcome(readGray(t('omrLab.synthetic'), testSheet(questions), questions));
      setBusy(false);
    }, 0);
  }

  const read = outcome?.read;
  return (
    <div className="grid min-w-0 gap-5">
      <Panel title={t('admin.tab.omr')}>
        <p className="text-kiwi-muted text-sm">{t('omrLab.intro')}</p>
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-44">
            <Field
              label={t('omrLab.questions')}
              type="number"
              min={1}
              max={400}
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
            />
          </div>
          <input
            ref={file}
            type="file"
            accept={SCAN_ACCEPT}
            className="sr-only"
            aria-label={t('omrLab.upload')}
            onChange={(e) => void upload(e.target.files)}
          />
          <Button disabled={busy} onClick={() => file.current?.click()}>
            {t('omrLab.upload')}
          </Button>
          <QuietButton className="border border-kiwi-border" disabled={busy} onClick={synthetic}>
            {t('omrLab.synthetic')}
          </QuietButton>
        </div>
        <p aria-live="polite" className="text-sm">
          {busy && t('omrLab.reading')}
          {!busy && outcome?.failure && (
            <span role="alert" className="text-kiwi-danger">
              {t(`omrLab.failed.${outcome.failure}` as MessageKey)}
            </span>
          )}
        </p>
      </Panel>
      {outcome && outcome.gray.width > 1 && (
        <Panel title={outcome.name}>
          <p className="text-kiwi-muted text-xs">{t('omrLab.legend')}</p>
          <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <canvas
              ref={canvas}
              className="h-auto w-full rounded-lg border border-kiwi-border bg-white"
            />
            {read && <ReadDetails read={read} />}
          </div>
        </Panel>
      )}
    </div>
  );
}

function ReadDetails({ read }: { read: SheetRead }) {
  const first = read.page * PER_SHEET;
  const row = (label: string, value: string, flagged = false) => (
    <div className="flex justify-between gap-3 border-kiwi-border border-b py-1.5 text-sm">
      <dt className="text-kiwi-muted">{label}</dt>
      <dd className={flagged ? 'font-medium text-amber-700' : 'font-medium'}>{value}</dd>
    </div>
  );
  return (
    <div className="grid content-start gap-3">
      <dl>
        {row(t('omrLab.roll'), read.roll || '–', read.rollFlagged)}
        {row(t('omrLab.set'), read.setCode ?? '–', read.setFlagged)}
        {row(t('omrLab.page'), String(read.page + 1))}
        {row(
          t('omrLab.flagged'),
          read.flagged.length > 0
            ? read.flagged.map((q) => t('omrLab.question', { n: q + 1 })).join(', ')
            : t('omrLab.none'),
          read.flagged.length > 0,
        )}
      </dl>
      <h3 className="font-medium text-sm">{t('omrLab.answers')}</h3>
      <ol className="grid grid-cols-5 gap-1 font-mono text-xs sm:grid-cols-8">
        {[...read.answers].map((a, i) => (
          <li
            key={i}
            className={`rounded border px-1 py-0.5 text-center ${
              read.flagged.includes(first + i)
                ? 'border-amber-400 bg-amber-50 text-amber-900'
                : 'border-kiwi-border'
            }`}
          >
            {first + i + 1}:{a}
          </li>
        ))}
      </ol>
    </div>
  );
}
