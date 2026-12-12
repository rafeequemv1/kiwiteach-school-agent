import type { PaperLayout, PrintQuestion, WrittenTestQuestion } from '@kiwiteach/shared';
import { ArrowLeft, Printer } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { t } from '../../i18n';
import { QuietButton } from '../../ui';
import { DARK_BUTTON } from '../../workspace';
import type { WrittenDoc } from '../ai-chat/made/written-frame';
import { WrittenLayoutPanel, type WrittenOptions } from '../ai-chat/made/written-layout';
import { useWrittenPages } from '../ai-chat/made/written-pages';
import { linesFor } from '../ai-chat/made/written-sheet';
import { failureText } from '../review/errors';
import { logoUrl } from '../settings/use-settings-extras';
import { printWhenReady, usePageRules } from './print/paper-style';
import { type PaperData, useSavePaperLayout } from './print/use-paper';
import './print/paper.css';

const SAVE_DELAY_MS = 600;

/** The written pages carry their own margins, so the printed page has none. */
const printCss = (size: PaperLayout['paperSize']) =>
  `@media print { @page { size: ${size === 'a4' ? 'A4' : 'letter'}; margin: 0; } }`;

/** A written test's questions as printable questions: no options, the marking scheme as the explanation. */
export function writtenPrintQuestions(written: readonly WrittenTestQuestion[]): PrintQuestion[] {
  return written.map((q) => ({
    id: q.id,
    chapterId: '',
    kind: 'other',
    difficulty: null,
    questionText: q.text,
    options: [],
    correctIndex: null,
    explanation: q.answer,
    topicTag: null,
    figureUrl: null,
    stemImageUrls: {},
    optionImageUrls: {},
    figureLayout: '',
    columnA: null,
    columnB: null,
    // Sections A and B print as the paper's section headings.
    chapterName: q.section,
    subjectName: null,
  }));
}

/**
 * A written class test's print page: the written paper's A4 pages (school
 * strip, title block, sections, marks on the right, ruled answer lines, the
 * marking scheme as the answer key), with the layout panel's controls that
 * suit a written paper. No cover page, OMR sheet or paper sets.
 */
export function PrintWrittenPaper({
  schoolId,
  testId,
  data,
  onBack,
}: {
  schoolId: string;
  testId: string;
  data: PaperData;
  onBack: () => void;
}) {
  const [layout, setLayout] = useState<PaperLayout>({ ...data.layout, columns: 1 });
  const [dirty, setDirty] = useState(false);
  const [options, setOptions] = useState<WrittenOptions>({
    subject: data.test.subject ?? '',
    instructions: true,
  });
  const save = useSavePaperLayout(schoolId, testId);
  const desk = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!dirty) return;
    const timer = setTimeout(() => {
      setDirty(false);
      save.mutate(layout);
    }, SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [dirty, layout, save.mutate]);

  const title = layout.examName || data.test.name;
  useEffect(() => {
    document.title = title;
  }, [title]);
  usePageRules(printCss(layout.paperSize));

  const marks = new Map(data.test.written.map((q) => [q.id, q.marks]));
  const doc: WrittenDoc = {
    layout,
    branding: data.branding,
    schoolName: data.schoolName,
    logo: data.logoVersion ? logoUrl(schoolId, data.logoVersion) : null,
    title,
    subject: options.subject.trim(),
    instructions: options.instructions ? t('skills.writtenInstructions').split('\n') : [],
  };
  const { pages, measure, count } = useWrittenPages(doc, {
    questions: writtenPrintQuestions(data.test.written),
    marks: (id) => {
      const m = marks.get(id) ?? null;
      return { marks: m, lines: linesFor(m, layout.answerLines) };
    },
    scheme: layout.answerKey,
  });
  const change = (patch: Partial<PaperLayout>) => {
    setLayout((old) => ({ ...old, ...patch, columns: 1 }));
    setDirty(true);
  };
  const status = save.isError
    ? failureText(save.error)
    : dirty || save.isPending
      ? t('paper.saving')
      : data.layoutSaved
        ? t('paper.saved')
        : '';

  return (
    <div className="flex h-dvh min-h-0 flex-col bg-kiwi-bg text-kiwi-text print:block print:h-auto print:bg-white">
      <header className="flex shrink-0 flex-wrap items-center gap-2 border-kiwi-border border-b bg-kiwi-surface px-3 py-2 print:hidden">
        <QuietButton className="inline-flex items-center gap-1" onClick={onBack}>
          <ArrowLeft aria-hidden="true" className="size-4" />
          {t('tests.back')}
        </QuietButton>
        <h1 className="min-w-0 flex-1 truncate font-semibold text-sm">
          {data.test.name}
          <span className="ml-2 rounded-full border border-kiwi-border px-2 py-0.5 font-medium text-[11px] text-kiwi-muted">
            {t('written.badge')} · {t('skills.pages', { count })}
          </span>
        </h1>
        <span role="status" className="text-kiwi-muted text-xs">
          {status}
        </span>
        <button
          type="button"
          className={DARK_BUTTON}
          onClick={() => void printWhenReady(desk.current)}
        >
          <Printer aria-hidden="true" className="size-4" />
          {t('tests.print')}
        </button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col md:flex-row print:block">
        <aside
          aria-label={t('paper.layoutPanel')}
          className="max-h-[45dvh] shrink-0 overflow-y-auto border-kiwi-border border-b bg-kiwi-surface p-4 md:max-h-none md:w-80 md:border-r md:border-b-0 print:hidden"
        >
          <p className="mb-5 text-kiwi-muted text-xs">{t('written.handMarked')}</p>
          <WrittenLayoutPanel
            className="grid gap-7"
            layout={layout}
            onLayout={change}
            options={options}
            onOptions={(p) => setOptions((old) => ({ ...old, ...p }))}
          />
        </aside>
        <div
          ref={desk}
          className="paper-desk min-h-0 flex-1 overflow-auto p-4 sm:p-6 print:overflow-visible print:p-0"
        >
          {data.test.written.length === 0 ? (
            <p className="py-10 text-center text-kiwi-muted text-sm">{t('tests.noQuestions')}</p>
          ) : (
            pages
          )}
        </div>
      </div>
      {measure}
    </div>
  );
}
