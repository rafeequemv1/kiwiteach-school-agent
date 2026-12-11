import { SET_CODES } from '@kiwiteach/shared';
import type { CSSProperties, ReactNode } from 'react';
import { t } from '../../../i18n';
import {
  BUBBLE,
  FRAME,
  MARK_SIZE,
  MARKS,
  type OmrPage,
  ORIENT,
  omrPages,
  type Pt,
  ROLL_BOX,
  rollDigits,
  SET_BOX,
  SHEET_BOX,
} from '../../paper-results/omr-geometry';
import type { SheetContext } from './paper-sheets';
import { OMR_MARGIN, sheetStyle } from './paper-style';

/**
 * The OMR answer sheet (decision 0020). Everything is placed in millimetres
 * from omr-geometry.ts, the same numbers the scan reader samples: four
 * corner squares to align on, roll number and set bubbles, then A to D for
 * each question. A sheet for a roster student comes with the name, roll
 * number and set already filled in.
 */

export interface OmrStudent {
  name: string;
  rollNumber: string | null;
}

const at = (x: number, y: number, w?: number, h?: number): CSSProperties => ({
  position: 'absolute',
  left: `${x}mm`,
  top: `${y}mm`,
  ...(w === undefined ? {} : { width: `${w}mm` }),
  ...(h === undefined ? {} : { height: `${h}mm` }),
});

function Bubble({ p, label, filled }: { p: Pt; label: string; filled?: boolean }) {
  const r = BUBBLE / 2;
  return (
    <span
      className={`omr-bubble${filled ? ' omr-filled' : ''}`}
      style={at(p.x - r, p.y - r, BUBBLE, BUBBLE)}
    >
      {label}
    </span>
  );
}

function Box({
  box,
  title,
}: {
  box: { x: number; y: number; w: number; h: number };
  title: string;
}) {
  return (
    <div className="omr-box" style={at(box.x, box.y, box.w, box.h)}>
      <p className="text-center font-semibold text-[7pt]">{title}</p>
    </div>
  );
}

function Square({ p, size }: { p: Pt; size: number }) {
  return <span className="omr-mark" style={at(p.x - size / 2, p.y - size / 2, size, size)} />;
}

function Header({ ctx, page }: { ctx: SheetContext; page: OmrPage }) {
  return (
    <div className="flex items-center gap-2" style={at(9, 7, 166, 18)}>
      {ctx.branding.onOmr && ctx.logo && (
        <img src={ctx.logo} alt="" className="h-[11mm] w-[11mm] object-contain" />
      )}
      <div className="min-w-0 flex-1 text-center">
        <p className="truncate font-bold text-[11pt] uppercase">{ctx.schoolName}</p>
        <h2 className="truncate font-bold text-[10pt]">
          {t('paper.omrTitle', { name: ctx.examName })}
        </h2>
        {page.pages > 1 && (
          <p className="text-[7.5pt]">
            {t('paper.omrSheetOf', { n: page.index + 1, of: page.pages })}
          </p>
        )}
      </div>
      {ctx.set.setCode && (
        <span className="border-[1.2pt] border-black px-2 py-0.5 font-bold text-[10pt]">
          {t('paper.setLabel', { code: ctx.set.setCode })}
        </span>
      )}
    </div>
  );
}

function Candidate({ student }: { student?: OmrStudent }) {
  const line = (label: string, value = '') => (
    <p className="flex items-end gap-2">
      <span className="shrink-0 font-semibold">{label}</span>
      <span className="h-[1.2em] flex-1 truncate border-black border-b-[0.5pt]">{value}</span>
    </p>
  );
  return (
    <div className="grid content-start gap-[2.5mm] text-[8.5pt]" style={at(9, 31, 80)}>
      {line(t('paper.candidateName'), student?.name)}
      {line(t('paper.rollNumber'), student?.rollNumber ?? '')}
      {line(t('paper.signature'))}
      <ul className="mt-[1mm] list-disc space-y-[0.6mm] pl-[4mm] text-[7pt] leading-snug">
        <li>{t('paper.omrHint1')}</li>
        <li>{t('paper.omrHint2')}</li>
        <li>{t('paper.omrHint3')}</li>
      </ul>
    </div>
  );
}

function SheetFrame({ page, ctx, student, setCode }: FrameProps): ReactNode {
  const digits = rollDigits(student?.rollNumber);
  return (
    <div className="relative" style={{ width: `${FRAME.w}mm`, height: `${FRAME.h}mm` }}>
      {MARKS.map((m) => (
        <Square key={`${m.x}-${m.y}`} p={m} size={MARK_SIZE} />
      ))}
      <Square p={ORIENT} size={ORIENT.size} />
      <Header ctx={ctx} page={page} />
      <Candidate student={student} />
      <Box box={ROLL_BOX} title={t('paper.rollNumber')} />
      {page.rollBoxes.map((p, d) => (
        <span key={`box-${p.x}`} className="omr-digit" style={at(p.x - 2.1, p.y - 2.5, 4.2, 5)}>
          {digits?.[d] ?? ''}
        </span>
      ))}
      {page.roll.map((column, d) =>
        column.map((p, v) => (
          <Bubble key={`${d}-${v}`} p={p} label={String(v)} filled={digits?.[d] === v} />
        )),
      )}
      <Box box={SET_BOX} title={t('paper.setCode')} />
      {page.set.map((p, i) => (
        <Bubble
          key={`set-${p.y}`}
          p={p}
          label={SET_CODES[i] ?? ''}
          filled={setCode === SET_CODES[i]}
        />
      ))}
      {page.sheet.length > 0 && (
        <>
          <Box box={SHEET_BOX} title={t('paper.omrSheet')} />
          {page.sheet.map((p, i) => (
            <Bubble key={`sheet-${p.x}`} p={p} label={String(i + 1)} filled={i === page.index} />
          ))}
        </>
      )}
      {page.questions.map((q) => (
        <span key={q.number}>
          <span className="omr-number" style={{ ...at(q.label.x - 8, q.label.y - 1.8, 8, 3.6) }}>
            {q.number}
          </span>
          {q.bubbles.map((b, k) => (
            <Bubble key={b.x} p={b} label={SET_CODES[k] ?? ''} />
          ))}
        </span>
      ))}
    </div>
  );
}

interface FrameProps {
  page: OmrPage;
  ctx: SheetContext;
  student?: OmrStudent;
  setCode: string | null;
}

/** One printed OMR sheet per page of the test; with `student`, filled in for them. */
export function OmrSheet({
  ctx,
  student,
  setCode,
}: {
  ctx: SheetContext;
  student?: OmrStudent;
  /** The set filled in on the sheet; the printed set when left out. */
  setCode?: string | null;
}) {
  const filledSet = setCode === undefined ? ctx.set.setCode : setCode;
  const label = student
    ? t('paper.omrFor', { name: student.name })
    : t('paper.omrTitle', { name: ctx.examName });
  return omrPages(ctx.set.questions.length).map((page) => (
    <section
      key={page.index}
      aria-label={label}
      className="paper-sheet paper omr"
      style={{ ...sheetStyle(ctx.layout), '--sheet-pad': OMR_MARGIN } as CSSProperties}
    >
      <SheetFrame page={page} ctx={ctx} student={student} setCode={filledSet} />
    </section>
  ));
}
