import { SET_CODES } from '@kiwiteach/shared';
import { t } from '../../../i18n';
import type { SheetContext } from './paper-sheets';
import { sheetStyle } from './paper-style';

const ROWS_PER_COLUMN = 25;
const ROLL_DIGITS = 6;

function Bubbles({ labels }: { labels: readonly string[] }) {
  return (
    <span className="inline-flex gap-[1.2mm]">
      {labels.map((l) => (
        <span key={l} className="paper-bubble">
          {l}
        </span>
      ))}
    </span>
  );
}

/** A bubble sheet for the set: roll number, set code, then one row of A to D per question. */
export function OmrSheet({ ctx }: { ctx: SheetContext }) {
  const { set } = ctx;
  const count = set.questions.length;
  const columns = Array.from({ length: Math.ceil(count / ROWS_PER_COLUMN) }, (_, c) =>
    Array.from(
      { length: Math.min(ROWS_PER_COLUMN, count - c * ROWS_PER_COLUMN) },
      (_, r) => c * ROWS_PER_COLUMN + r + 1,
    ),
  );
  const showBrand = ctx.branding.onOmr;
  return (
    <section
      aria-label={t('paper.omr')}
      className="paper-sheet paper omr"
      style={{ ...sheetStyle(ctx.layout), fontSize: '9pt', lineHeight: 1.3 }}
    >
      <header className="mb-[4mm] flex items-center gap-3 border-black border-b-[1.5pt] pb-[2mm]">
        {showBrand && ctx.logo && (
          <img src={ctx.logo} alt="" className="h-[12mm] w-[12mm] object-contain" />
        )}
        <div className="flex-1 text-center">
          <p className="font-bold text-[1.2em] uppercase">{ctx.schoolName}</p>
          <h2 className="font-bold">{t('paper.omrTitle', { name: ctx.examName })}</h2>
        </div>
      </header>
      <div className="mb-[4mm] grid grid-cols-[minmax(0,1fr)_auto_auto] gap-4">
        <div className="grid content-start gap-[3mm]">
          {[t('paper.candidateName'), t('paper.signature')].map((label) => (
            <p key={label} className="flex items-end gap-2">
              <span className="shrink-0 font-semibold">{label}</span>
              <span className="h-[1.2em] flex-1 border-black border-b-[0.5pt]" />
            </p>
          ))}
        </div>
        <div className="border-[0.5pt] border-black p-[1.5mm]">
          <p className="mb-[1mm] text-center font-semibold">{t('paper.rollNumber')}</p>
          <div className="flex gap-[1mm]">
            {Array.from({ length: ROLL_DIGITS }, (_, d) => (
              <div key={d} className="grid justify-items-center gap-[0.8mm]">
                <span className="h-[5mm] w-[4.2mm] border-[0.5pt] border-black" />
                {Array.from({ length: 10 }, (_, n) => (
                  <span key={n} className="paper-bubble">
                    {n}
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
        <div className="border-[0.5pt] border-black p-[1.5mm]">
          <p className="mb-[1mm] text-center font-semibold">{t('paper.setCode')}</p>
          <div className="grid justify-items-center gap-[0.8mm]">
            {SET_CODES.map((code) => (
              <span
                key={code}
                className="paper-bubble"
                style={code === set.setCode ? { background: '#000', color: '#fff' } : undefined}
              >
                {code}
              </span>
            ))}
          </div>
        </div>
      </div>
      <div className="flex flex-wrap gap-x-[6mm] gap-y-[3mm]">
        {columns.map((rows) => (
          <ol
            key={rows[0]}
            className="paper-keep grid gap-[1.1mm] border-[0.5pt] border-black p-[1.5mm]"
          >
            {rows.map((n) => (
              <li key={n} className="flex items-center gap-[2mm] tabular-nums">
                <span className="w-[6mm] text-right font-semibold">{n}</span>
                <Bubbles labels={['A', 'B', 'C', 'D']} />
              </li>
            ))}
          </ol>
        ))}
      </div>
    </section>
  );
}
