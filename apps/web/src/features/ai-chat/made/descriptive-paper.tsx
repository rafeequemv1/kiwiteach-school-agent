import {
  DEFAULT_PAPER_BRANDING,
  DEFAULT_PAPER_LAYOUT,
  type PaperLayout,
  routes,
} from '@kiwiteach/shared';
import { useQuery } from '@tanstack/react-query';
import { FileDown, SlidersHorizontal } from 'lucide-react';
import { useRef, useState } from 'react';
import { t } from '../../../i18n';
import { api } from '../../../lib/api';
import { useMe } from '../../auth/use-me';
import { PAPER_MM, usePageRules } from '../../class-tests/print/paper-style';
import { logoUrl } from '../../settings/use-settings-extras';
import { useAgent } from '../agent/use-approvals';
import { cleanBlock } from './clean-text';
import { parseDescriptive } from './parse-skills';
import { DownloadButton, fileName, PrintButton, saveFile, TOOL_BUTTON, usePrint } from './print';
import { SaveWrittenTest, writtenTestBody } from './save-written';
import { useFitZoom } from './use-fit-zoom';
import type { WrittenDoc } from './written-frame';
import { WrittenLayoutPanel, type WrittenOptions } from './written-layout';
import { useWrittenPages } from './written-pages';
import { linesFor, writtenLayout, writtenSheet } from './written-sheet';
import '../../class-tests/print/paper.css';

/** Printed pages are the preview's pages: the sheet itself carries the margins. */
const printCss = (size: PaperLayout['paperSize']) =>
  `@media print { @page { size: ${size === 'a4' ? 'A4' : 'letter'}; margin: 0; } }`;

/** The school's name, logo and paper branding, as the class-test paper prints them. */
export function useSchoolPaper(schoolId: string | undefined) {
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
  const schoolId = useAgent()?.schoolId;
  const school = useSchoolPaper(schoolId);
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
  usePageRules(printCss(layout.paperSize));
  const { set, marks } = writtenSheet(paper);
  const doc: WrittenDoc = {
    layout,
    branding: school.branding,
    schoolName: school.schoolName,
    logo: school.logo,
    title: layout.examName || title,
    subject: options.subject.trim(),
    instructions: options.instructions ? t('skills.writtenInstructions').split('\n') : [],
  };
  const { pages, measure, count } = useWrittenPages(doc, {
    questions: set.questions,
    marks: (id) => ({ marks: marks[id] ?? null, lines: linesFor(marks[id], layout.answerLines) }),
    scheme: layout.answerKey,
  });

  if (paper.sections.length === 0) {
    return <p className="text-kiwi-muted text-sm">{t('made.unreadable')}</p>;
  }
  const printAsPdf = () => {
    // "Save as PDF" in the print dialog names the file after the page title.
    const old = document.title;
    document.title = fileName(doc.title, 'paper');
    window.addEventListener(
      'afterprint',
      () => {
        document.title = old;
      },
      { once: true },
    );
    print(pages);
  };

  return (
    <figure className="relative grid min-w-0 gap-3">
      <figcaption className="sr-only">{doc.title}</figcaption>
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
        <span className="text-[11px] text-kiwi-muted">{t('skills.pages', { count })}</span>
        <span className="flex-1" />
        <SaveWrittenTest
          schoolId={schoolId}
          body={() => writtenTestBody(paper, layout, doc.title, options.subject)}
        />
        <PrintButton label={t('tests.print')} onClick={() => print(pages)} />
        <button type="button" onClick={printAsPdf} className={TOOL_BUTTON}>
          <FileDown aria-hidden="true" className="size-4" />
          {t('skills.downloadPdf')}
        </button>
        <DownloadButton
          label={t('skills.markdown')}
          onClick={() =>
            saveFile(
              `${fileName(doc.title, 'paper')}.md`,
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
        <div style={{ zoom }}>{pages}</div>
      </div>
      {measure}
      {portal}
    </figure>
  );
}
