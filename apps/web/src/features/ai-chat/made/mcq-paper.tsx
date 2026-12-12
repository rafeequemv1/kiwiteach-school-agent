import type { PaperLayout } from '@kiwiteach/shared';
import { FileDown, SlidersHorizontal } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { t } from '../../../i18n';
import { QuestionPages } from '../../class-tests/print/paper-pages';
import { AnswerKeySheet, type SheetContext } from '../../class-tests/print/paper-sheets';
import { PAPER_MM, pageCss, usePageRules } from '../../class-tests/print/paper-style';
import { useAgent } from '../agent/use-approvals';
import { useSchoolPaper } from './descriptive-paper';
import { McqLayoutPanel, type McqOptions } from './mcq-layout';
import { parseMcqPaper } from './mcq-parse';
import { mcqLayout, mcqSet, mcqTestBody } from './mcq-sheet';
import type { Pages } from './paginate';
import { fileName, PrintButton, TOOL_BUTTON, usePrint } from './print';
import { SaveMcqTest } from './save-mcq';
import { useFitZoom } from './use-fit-zoom';
import '../../class-tests/print/paper.css';

/**
 * An MCQ paper the assistant wrote, in the Paper tab, drawn as the class-test
 * printed paper: real A4 pages with the school's header (name, logo, class,
 * subject, time, marks), the instructions, two columns with options in a
 * 2 x 2 grid when short, page numbers, and the answer key page on demand.
 * Print and Download PDF print exactly these pages; Save as class test keeps
 * the questions as the school's own.
 */
export function McqPaperView({ source }: { source: string }) {
  const paper = useMemo(() => parseMcqPaper(source), [source]);
  const schoolId = useAgent()?.schoolId;
  const school = useSchoolPaper(schoolId);
  const [patch, setPatch] = useState<Partial<PaperLayout>>({});
  const [options, setOptions] = useState<McqOptions>({
    subject: paper.subject,
    instructions: true,
  });
  const [answers, setAnswers] = useState<Record<string, number | null>>({});
  const [panel, setPanel] = useState(false);
  const [pages, setPages] = useState<Pages | null>(null);
  const desk = useRef<HTMLElement>(null);
  const { print, portal } = usePrint();
  const title = paper.title || t('mcq.title');
  const layout = { ...mcqLayout(paper, title, school.defaults), ...patch };
  const zoom = useFitZoom(desk, PAPER_MM[layout.paperSize].w);
  const footer = (on: boolean) => (on ? school.branding.footerText : '');
  usePageRules(
    pageCss(
      layout,
      { paper: footer(school.branding.onTest), key: footer(school.branding.onKey), omr: '' },
      t('paper.page'),
    ),
  );
  const set = mcqSet(paper, answers);
  const instructions =
    paper.instructions.length > 0 ? paper.instructions : t('mcq.defaultInstructions').split('\n');
  const ctx: SheetContext = {
    layout,
    branding: school.branding,
    schoolName: school.schoolName,
    logo: school.logo,
    examName: layout.examName || title,
    set,
    meta: {},
    headerInstructions: options.instructions ? instructions : [],
    subject: options.subject.trim(),
  };

  if (set.questions.length === 0) {
    return <p className="text-kiwi-muted text-sm">{t('made.unreadable')}</p>;
  }
  const sheets = (fixed?: Pages) => (
    <>
      <QuestionPages ctx={ctx} fixed={fixed} onPages={fixed ? undefined : setPages} />
      {layout.answerKey && <AnswerKeySheet ctx={ctx} />}
    </>
  );
  const printPages = () => print(sheets(pages ?? undefined));
  const printAsPdf = () => {
    // "Save as PDF" in the print dialog names the file after the page title.
    const old = document.title;
    document.title = fileName(ctx.examName, 'mcq-paper');
    window.addEventListener(
      'afterprint',
      () => {
        document.title = old;
      },
      { once: true },
    );
    printPages();
  };
  const count = (pages?.length ?? 1) + (layout.answerKey ? 1 : 0);
  const unanswered = set.questions.flatMap((q, i) =>
    q.correctIndex === null ? [{ id: q.id, number: i + 1, options: q.options.length }] : [],
  );

  return (
    <figure className="relative grid min-w-0 gap-3">
      <figcaption className="sr-only">{ctx.examName}</figcaption>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-pressed={layout.answerKey}
          onClick={() => setPatch((p) => ({ ...p, answerKey: !layout.answerKey }))}
          className={`${TOOL_BUTTON} ${layout.answerKey ? 'border-emerald-300 bg-emerald-50 text-emerald-900' : ''}`}
        >
          {layout.answerKey ? t('mcq.hideKey') : t('mcq.showKey')}
        </button>
        <button
          type="button"
          aria-expanded={panel}
          onClick={() => setPanel((p) => !p)}
          className={TOOL_BUTTON}
        >
          <SlidersHorizontal aria-hidden="true" className="size-4" />
          {t('skills.layout')}
        </button>
        <span className="text-[11px] text-kiwi-muted">{t('skills.pages', { count })}</span>
        <span className="flex-1" />
        <SaveMcqTest
          schoolId={schoolId}
          unanswered={unanswered}
          onAnswer={(id, answer) => setAnswers((a) => ({ ...a, [id]: answer }))}
          body={() =>
            mcqTestBody(set, layout, {
              name: ctx.examName,
              subject: options.subject,
              instructions: options.instructions ? instructions : [],
            })
          }
        />
        <PrintButton label={t('tests.print')} onClick={printPages} />
        <button type="button" onClick={printAsPdf} className={TOOL_BUTTON}>
          <FileDown aria-hidden="true" className="size-4" />
          {t('skills.downloadPdf')}
        </button>
      </div>
      {paper.cut > 0 && (
        <p role="note" className="text-[12px] text-amber-800">
          {t('mcq.cutNote', { count: paper.cut })}
        </p>
      )}
      {panel && (
        <McqLayoutPanel
          layout={layout}
          onLayout={(p) => setPatch((old) => ({ ...old, ...p }))}
          options={options}
          onOptions={(p) => setOptions((old) => ({ ...old, ...p }))}
        />
      )}
      <section
        ref={desk}
        aria-label={t('mcq.pagesLabel')}
        className="paper-desk min-w-0 overflow-hidden rounded-xl p-3"
      >
        <div style={{ zoom }}>{sheets()}</div>
      </section>
      {portal}
    </figure>
  );
}
