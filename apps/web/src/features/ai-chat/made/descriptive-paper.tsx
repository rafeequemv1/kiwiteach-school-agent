import {
  DEFAULT_PAPER_BRANDING,
  DEFAULT_PAPER_LAYOUT,
  type PaperBranding,
  type PaperLayout,
  routes,
} from '@kiwiteach/shared';
import { useQuery } from '@tanstack/react-query';
import { FileDown, SlidersHorizontal } from 'lucide-react';
import { type ReactNode, useRef, useState } from 'react';
import { t } from '../../../i18n';
import { api } from '../../../lib/api';
import { useMe } from '../../auth/use-me';
import {
  QuestionSheet,
  SchemeSheet,
  type SheetContext,
} from '../../class-tests/print/paper-sheets';
import { PAPER_MM, pageCss, usePageRules } from '../../class-tests/print/paper-style';
import { logoUrl } from '../../settings/use-settings-extras';
import { useAgent } from '../agent/use-approvals';
import { cleanBlock } from './clean-text';
import { parseDescriptive } from './parse-skills';
import { DownloadButton, fileName, PrintButton, saveFile, TOOL_BUTTON, usePrint } from './print';
import { RichText } from './rich-text';
import { useFitZoom } from './use-fit-zoom';
import { WrittenLayoutPanel, type WrittenOptions } from './written-layout';
import { linesFor, writtenLayout, writtenSheet } from './written-sheet';
import '../../class-tests/print/paper.css';

/** Stems and marking points: the chat's clean text (maths only where marked), lines kept. */
const drawText = (text: string): ReactNode => (
  <span className="whitespace-pre-line">
    <RichText text={text} />
  </span>
);

/** The school's name, logo and paper branding, as the class-test paper prints them. */
function useSchoolPaper(schoolId: string | undefined) {
  const me = useMe();
  // The school's paper settings need test rights; without them the paper uses the defaults.
  const settings = useQuery({
    queryKey: ['paper-settings', schoolId],
    queryFn: ({ signal }) =>
      api(routes.paperSettings, { params: { schoolId: schoolId ?? '' }, signal }),
    enabled: Boolean(schoolId),
    retry: false,
  });
  const school = me.data?.schools.find((s) => s.id === schoolId) ?? me.data?.schools[0];
  return {
    schoolName: school?.name ?? '',
    logo: school?.logoVersion ? logoUrl(school.id, school.logoVersion) : null,
    branding: (schoolId && settings.data?.branding) || DEFAULT_PAPER_BRANDING,
    defaults: (schoolId && settings.data?.defaults) || DEFAULT_PAPER_LAYOUT,
  };
}

/**
 * A descriptive (short and long answer) paper the assistant wrote, drawn as
 * the class-test printed paper: an A4 sheet with the school's header, class,
 * subject, time and marks, sections, marks against each question and ruled
 * answer lines, and the marking scheme as the answer key page. The old
 * School Agent showed these in its ordinary paper preview the same way.
 */
export function DescriptivePaper({ source }: { source: string }) {
  const paper = parseDescriptive(source);
  const school = useSchoolPaper(useAgent()?.schoolId);
  const [patch, setPatch] = useState<Partial<PaperLayout>>({});
  const [options, setOptions] = useState<WrittenOptions>({
    subject: paper.subject,
    instructions: true,
  });
  const [panel, setPanel] = useState(false);
  const desk = useRef<HTMLDivElement>(null);
  const { print, portal } = usePrint();
  const title = paper.title || t('skills.descriptive');
  const layout = { ...writtenLayout(paper, title, school.defaults), ...patch };
  const zoom = useFitZoom(desk, PAPER_MM[layout.paperSize].w);
  const footer = (on: boolean) => (on ? school.branding.footerText : '');
  usePageRules(
    pageCss(
      layout,
      { paper: footer(school.branding.onTest), key: footer(school.branding.onKey), omr: '' },
      t('paper.page'),
    ),
  );

  if (paper.sections.length === 0) {
    return <p className="text-kiwi-muted text-sm">{t('made.unreadable')}</p>;
  }
  const { set, marks } = writtenSheet(paper);
  const ctx: SheetContext = {
    layout,
    branding: school.branding,
    schoolName: school.schoolName,
    logo: school.logo,
    examName: layout.examName || title,
    set,
    meta: {},
    written: {
      marks: (id) => ({
        marks: marks[id] ?? null,
        lines: linesFor(marks[id], layout.answerLines),
      }),
      text: drawText,
      subject: options.subject.trim(),
      instructions: options.instructions ? t('skills.writtenInstructions').split('\n') : [],
    },
  };
  const sheets = (
    <Sheets ctx={ctx} branding={school.branding} logo={school.logo} scheme={layout.answerKey} />
  );
  const printAsPdf = () => {
    // "Save as PDF" in the print dialog names the file after the page title.
    const old = document.title;
    document.title = fileName(ctx.examName, 'paper');
    window.addEventListener(
      'afterprint',
      () => {
        document.title = old;
      },
      { once: true },
    );
    print(sheets);
  };

  return (
    <figure className="grid min-w-0 gap-3">
      <figcaption className="sr-only">{ctx.examName}</figcaption>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-pressed={layout.answerKey}
          onClick={() => setPatch((p) => ({ ...p, answerKey: !layout.answerKey }))}
          className={`${TOOL_BUTTON} ${layout.answerKey ? 'border-emerald-300 bg-emerald-50 text-emerald-900' : ''}`}
        >
          {layout.answerKey ? t('skills.hideScheme') : t('skills.showScheme')}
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
        <span className="flex-1" />
        <PrintButton label={t('tests.print')} onClick={() => print(sheets)} />
        <button type="button" onClick={printAsPdf} className={TOOL_BUTTON}>
          <FileDown aria-hidden="true" className="size-4" />
          {t('skills.downloadPdf')}
        </button>
        <DownloadButton
          label={t('skills.markdown')}
          onClick={() =>
            saveFile(
              `${fileName(ctx.examName, 'paper')}.md`,
              'text/markdown;charset=utf-8',
              cleanBlock(source),
            )
          }
        />
      </div>
      {panel && (
        <WrittenLayoutPanel
          layout={layout}
          onLayout={(p) => setPatch((old) => ({ ...old, ...p }))}
          options={options}
          onOptions={(p) => setOptions((old) => ({ ...old, ...p }))}
        />
      )}
      <div ref={desk} className="paper-desk min-w-0 overflow-hidden rounded-xl p-3">
        <div style={{ zoom }}>{sheets}</div>
      </div>
      {portal}
    </figure>
  );
}

function Sheets({
  ctx,
  branding,
  logo,
  scheme,
}: {
  ctx: SheetContext;
  branding: PaperBranding;
  logo: string | null;
  scheme: boolean;
}) {
  return (
    <>
      {/* In print one fixed watermark repeats on every page (paper.css). */}
      {branding.watermark && logo && (
        <div className="paper-watermark paper-watermark-every-page" aria-hidden="true">
          <img src={logo} alt="" />
        </div>
      )}
      <QuestionSheet ctx={ctx} />
      {scheme && <SchemeSheet ctx={ctx} />}
    </>
  );
}
