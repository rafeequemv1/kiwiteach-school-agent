import { answerText, hasAnswer } from '@kiwiteach/questions/scoring';
import type {
  PaperBranding,
  PaperLayout,
  PrintQuestion,
  PrintQuestionMeta,
} from '@kiwiteach/shared';
import type { ReactNode } from 'react';
import { t } from '../../../i18n';
import { MathText } from '../../question-bank/math';
import { maxMarks, type PrintSet, sections } from './paper-model';
import { PaperQuestionView } from './paper-question';
import { sheetStyle } from './paper-style';

/** What every sheet of one printed set needs. */
export interface SheetContext {
  layout: PaperLayout;
  branding: PaperBranding;
  schoolName: string;
  /** The school's logo address, or null without one. */
  logo: string | null;
  examName: string;
  set: PrintSet;
  /** Bank details by question id (time, rating, source figure), printed when the layout asks. */
  meta: Record<string, PrintQuestionMeta>;
  /** Instructions printed under the header (a paper without a cover page, as the AI chat's). */
  headerInstructions?: string[];
  /** The subject, printed in the header's details row. */
  subject?: string;
}

export function Sheet({
  ctx,
  kind,
  label,
  watermark,
  children,
}: {
  ctx: SheetContext;
  kind?: 'answer-key' | 'omr' | 'paper-page';
  label: string;
  watermark: boolean;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={label}
      className={`paper-sheet paper ${kind ?? ''}`}
      style={sheetStyle(ctx.layout)}
    >
      {watermark && ctx.logo && ctx.branding.watermark && (
        <div className="paper-watermark" aria-hidden="true">
          <img src={ctx.logo} alt="" />
        </div>
      )}
      <div className="relative z-10">{children}</div>
    </section>
  );
}

function SetBadge({ code }: { code: string | null }) {
  if (!code) return null;
  return (
    <span className="shrink-0 border-[1.5pt] border-black px-2 py-0.5 font-bold text-[1.1em]">
      {t('paper.setLabel', { code })}
    </span>
  );
}

/** School, exam and set, then the class, date, duration and marks row (the old paper header). */
export function PaperHeader({
  ctx,
  showLogo,
  title,
}: {
  ctx: SheetContext;
  showLogo: boolean;
  title?: string;
}) {
  const { layout, set } = ctx;
  const details = [
    layout.className && t('paper.class', { value: layout.className }),
    ctx.subject && t('paper.subject', { value: ctx.subject }),
    layout.date && t('paper.date', { value: layout.date }),
    layout.duration && t('paper.duration', { value: layout.duration }),
    t('paper.maxMarks', { value: maxMarks(layout, set.questions.length) }),
  ].filter(Boolean);
  return (
    <header className="paper-keep mb-[1em] border-black border-b-[1.5pt] pb-[0.5em]">
      <div className="flex items-center gap-3">
        {showLogo && ctx.logo ? (
          <img src={ctx.logo} alt="" className="h-[14mm] w-[14mm] shrink-0 object-contain" />
        ) : (
          <span className="w-0" />
        )}
        <div className="grid min-w-0 flex-1 justify-items-center text-center">
          <p className="font-bold text-[1.25em] uppercase tracking-wide">{ctx.schoolName}</p>
          <h1 className="font-bold text-[1.1em]">{title ?? ctx.examName}</h1>
        </div>
        <SetBadge code={set.setCode} />
      </div>
      <p className="mt-[0.4em] flex flex-wrap justify-between gap-x-4 border-black border-t-[0.5pt] pt-[0.3em] font-semibold text-[0.9em]">
        {details.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </p>
      {(ctx.headerInstructions?.length ?? 0) > 0 && (
        <div className="mt-[0.4em] text-[0.9em]">
          <p className="font-bold">{t('paper.instructions')}</p>
          <ol className="list-decimal pl-[1.4em]">
            {ctx.headerInstructions?.map((line, i) => (
              <li key={i}>
                <MathText text={line} />
              </li>
            ))}
          </ol>
        </div>
      )}
    </header>
  );
}

/** Candidate details and the instructions, on a page of their own. */
export function CoverSheet({ ctx }: { ctx: SheetContext }) {
  const lines = ctx.layout.instructions
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (ctx.set.questions.some((q) => q.kind === 'multi')) lines.push(t('paper.severalInstruction'));
  return (
    <Sheet ctx={ctx} label={t('paper.cover')} watermark={ctx.branding.onTest}>
      <PaperHeader ctx={ctx} showLogo={ctx.branding.onTest} />
      <div className="paper-keep mb-[1.2em] grid grid-cols-2 gap-x-6 gap-y-[0.9em]">
        {[
          t('paper.candidateName'),
          t('paper.rollNumber'),
          t('paper.section'),
          t('paper.signature'),
        ].map((label) => (
          <p key={label} className="flex items-end gap-2">
            <span className="shrink-0 font-semibold">{label}</span>
            <span className="h-[1.2em] flex-1 border-black border-b-[0.5pt]" />
          </p>
        ))}
      </div>
      {ctx.layout.coverChapters && <CoverChapters ctx={ctx} />}
      {lines.length > 0 && (
        <div className="paper-keep">
          <h2 className="mb-[0.4em] font-bold uppercase tracking-wide">
            {t('paper.instructions')}
          </h2>
          <ol className="list-decimal space-y-[0.3em] pl-[1.4em]">
            {lines.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ol>
        </div>
      )}
    </Sheet>
  );
}

/** The chapters the paper covers, with how many questions each (the old cover's chapter list). */
function CoverChapters({ ctx }: { ctx: SheetContext }) {
  const counts = new Map<string, number>();
  for (const q of ctx.set.questions) {
    const name = q.chapterName ?? t('paper.noChapter');
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return (
    <div className="paper-keep mb-[1.2em]">
      <h2 className="mb-[0.4em] font-bold uppercase tracking-wide">{t('paper.chaptersCovered')}</h2>
      <ul className="grid grid-cols-2 gap-x-6 gap-y-[0.2em]">
        {[...counts].map(([name, n]) => (
          <li key={name} className="flex justify-between gap-2">
            <span>{name}</span>
            <span className="tabular-nums">{n}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The questions, in one or two columns (or a grid of boxes), with optional section headings. */
export function QuestionSheet({ ctx }: { ctx: SheetContext }) {
  const { layout } = ctx;
  return (
    <Sheet ctx={ctx} label={t('paper.questionPaper')} watermark={ctx.branding.onTest}>
      <PaperHeader ctx={ctx} showLogo={ctx.branding.onTest && !layout.coverPage} />
      <div
        className={layout.gridView ? 'paper-grid' : layout.columns === 2 ? 'paper-columns-2' : ''}
      >
        {sections(ctx.set, layout).map((section) => (
          <div key={`${section.start}`}>
            {section.title && (
              <h2 className="paper-section-title mb-[0.5em] border-black border-y-[0.5pt] py-[0.15em] text-center font-bold uppercase tracking-wide">
                {section.title}
              </h2>
            )}
            {section.questions.map((q, i) => (
              <PaperQuestionView
                key={q.id}
                question={q}
                number={section.start + i}
                layout={layout}
                meta={ctx.meta[q.id]}
              />
            ))}
          </div>
        ))}
      </div>
    </Sheet>
  );
}

const isExplained = (q: PrintQuestion) => !!(q.explanation || q.explanationFigure);

/** The key's cell: "(B)", "(A, C)" for several options, or the number itself. */
export function keyCell(q: PrintQuestion): string {
  const answer = answerText(q);
  if (answer === null) return '—';
  return q.kind === 'numeric' ? answer : `(${answer})`;
}

function explainedAnswer(q: PrintQuestion): string {
  const answer = answerText(q) ?? '';
  return q.kind === 'numeric'
    ? t('paper.ansNumber', { value: answer })
    : t('paper.ans', { letter: answer });
}

/** Answers in a compact grid, then explanations if asked for. */
export function AnswerKeySheet({ ctx }: { ctx: SheetContext }) {
  const { layout, set } = ctx;
  const title = set.setCode
    ? t('paper.answerKeySet', { name: ctx.examName, code: set.setCode })
    : t('paper.answerKeyFor', { name: ctx.examName });
  const explained = layout.explanations ? set.questions.filter(isExplained) : [];
  return (
    <Sheet ctx={ctx} kind="answer-key" label={title} watermark={ctx.branding.onKey}>
      <header className="paper-keep mb-[0.8em] flex items-center gap-3 border-black border-b-[1pt] pb-[0.4em]">
        {ctx.branding.onKey && ctx.logo && (
          <img src={ctx.logo} alt="" className="h-[10mm] w-[10mm] object-contain" />
        )}
        <div className="flex-1">
          <p className="font-semibold">{ctx.schoolName}</p>
          <h2 className="font-bold text-[1.15em]">{title}</h2>
        </div>
      </header>
      <ol
        className={`grid gap-x-4 gap-y-[0.15em] tabular-nums ${
          // An accepted range of numbers needs more room than a letter.
          set.questions.some((q) => keyCell(q).length > 9) ? 'grid-cols-3' : 'grid-cols-5'
        }`}
      >
        {set.questions.map((q, i) => (
          <li key={q.id}>
            {i + 1}. <strong>{keyCell(q)}</strong>
          </li>
        ))}
      </ol>
      {explained.length > 0 && (
        <div className="mt-[1em] grid gap-[0.5em]">
          <h3 className="font-bold">{t('tests.explanations')}</h3>
          {set.shuffledOptions && <p className="text-[0.85em] italic">{t('paper.shuffledNote')}</p>}
          {set.questions.map((q, i) =>
            isExplained(q) && layout.explanations ? (
              <div key={q.id} className="paper-keep">
                <strong>{i + 1}.</strong> {hasAnswer(q) && <strong>{explainedAnswer(q)} </strong>}
                {q.explanation && <MathText text={q.explanation} />}
                {q.explanationFigure && (
                  <figure className="mt-[0.4em] grid justify-items-center gap-[0.2em]">
                    <img
                      src={q.explanationFigure.url}
                      alt={t('bank.explanationFigure')}
                      className="paper-figure paper-keep"
                    />
                    {q.explanationFigure.note && (
                      <figcaption className="text-center text-[0.85em]">
                        <MathText text={q.explanationFigure.note} />
                      </figcaption>
                    )}
                  </figure>
                )}
              </div>
            ) : null,
          )}
        </div>
      )}
    </Sheet>
  );
}
