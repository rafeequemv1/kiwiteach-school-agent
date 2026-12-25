import { isWideKind, type PaperLayout } from '@kiwiteach/shared';
import { ArrowLeft, Printer } from 'lucide-react';
import { Fragment, useEffect, useRef, useState } from 'react';
import { t } from '../../i18n';
import { CenteredMessage, QuietButton } from '../../ui';
import { DARK_BUTTON, LIGHT_BUTTON } from '../../workspace';
import { failureText } from '../review/errors';
import { logoUrl } from '../settings/use-settings-extras';
import { OmrRosterPanel, useOmrRoster } from './print/omr-roster-panel';
import { PaperLayoutPanel } from './print/paper-layout-panel';
import { buildSet } from './print/paper-model';
import { OmrSheet } from './print/paper-omr';
import { QuestionPages } from './print/paper-pages';
import { ALL_SETS, PaperSetsPanel } from './print/paper-sets-panel';
import { AnswerKeySheet, CoverSheet, QuestionSheet, type SheetContext } from './print/paper-sheets';
import { pageCss, printWhenReady, usePageRules } from './print/paper-style';
import {
  type PaperData,
  useSavePaperLayout,
  useSetPaperSettings,
  useTestPaper,
} from './print/use-paper';
import { PrintWrittenPaper } from './print-written';
import './print/paper.css';

const SAVE_DELAY_MS = 600;

/**
 * The paper as it prints, with the old app's layout panel beside a live
 * preview: cover page, questions, OMR sheet and answer key for each set.
 */
export function PrintPaper({
  schoolId,
  testId,
  onBack,
}: {
  schoolId: string;
  schoolName?: string;
  testId: string;
  onBack: () => void;
}) {
  const paper = useTestPaper(schoolId, testId);
  if (paper.isPending) return <CenteredMessage>{t('common.loading')}</CenteredMessage>;
  if (paper.isError) return <CenteredMessage>{t('tests.notFound')}</CenteredMessage>;
  if (paper.data.test.paperKind === 'written') {
    return (
      <PrintWrittenPaper schoolId={schoolId} testId={testId} data={paper.data} onBack={onBack} />
    );
  }
  return <PrintPaperLoaded schoolId={schoolId} testId={testId} data={paper.data} onBack={onBack} />;
}

function PrintPaperLoaded({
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
  const [layout, setLayout] = useState<PaperLayout>(data.layout);
  const [dirty, setDirty] = useState(false);
  const [chosen, setChosen] = useState('A');
  const [rosterClass, setRosterClass] = useState('');
  const roster = useOmrRoster(schoolId, layout.omrSheet ? rosterClass : '');
  const save = useSavePaperLayout(schoolId, testId);
  const defaults = useSetPaperSettings(schoolId);
  const desk = useRef<HTMLDivElement>(null);
  const { branding, variants } = data;

  // Each change is saved for the test a moment after the last one.
  useEffect(() => {
    if (!dirty) return;
    const timer = setTimeout(() => {
      setDirty(false);
      save.mutate(layout);
    }, SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [dirty, layout, save.mutate]);

  const examName = layout.examName || data.test.name;
  useEffect(() => {
    document.title = examName;
  }, [examName]);

  const logo = data.logoVersion ? logoUrl(schoolId, data.logoVersion) : null;
  const footer = (on: boolean) => (on ? branding.footerText : '');
  usePageRules(
    pageCss(
      layout,
      { paper: footer(branding.onTest), key: footer(branding.onKey), omr: footer(branding.onOmr) },
      t('paper.page'),
    ),
  );

  const printed =
    variants.length === 0
      ? [undefined]
      : chosen === ALL_SETS
        ? variants
        : [variants.find((v) => v.setCode === chosen) ?? variants[0]];
  const sets = printed.map((v) => buildSet(data.test.questions, v, layout));
  const unmarked = data.test.questions.filter((q) => isWideKind(q.kind)).length;
  const ctx = (set: (typeof sets)[number]): SheetContext => ({
    layout,
    branding,
    schoolName: data.schoolName,
    logo,
    examName,
    set,
    meta: data.questionMeta,
  });
  const change = (patch: Partial<PaperLayout>) => {
    setLayout((old) => ({ ...old, ...patch }));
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
        <h1 className="min-w-0 flex-1 truncate font-semibold text-sm">{data.test.name}</h1>
        <span role="status" className="text-kiwi-muted text-xs">
          {status}
        </span>
        {data.canSetDefaults && (
          <button
            type="button"
            className={LIGHT_BUTTON}
            disabled={defaults.isPending}
            onClick={() => defaults.mutate({ defaults: layout })}
          >
            {defaults.isSuccess ? t('paper.defaultSaved') : t('paper.saveDefault')}
          </button>
        )}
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
          <div className="grid gap-7">
            <PaperSetsPanel
              schoolId={schoolId}
              testId={testId}
              variants={variants}
              chosen={chosen}
              onChoose={setChosen}
            />
            <PaperLayoutPanel layout={layout} onChange={change} />
            {layout.omrSheet && unmarked > 0 && (
              <p role="status" className="rounded-md bg-amber-500/10 px-3 py-2 text-xs">
                {t('omr.unmarkedPrint', { count: unmarked })}
              </p>
            )}
            {layout.omrSheet && (
              <OmrRosterPanel
                schoolId={schoolId}
                classId={rosterClass}
                onClass={setRosterClass}
                manySets={sets.length > 1}
              />
            )}
            {defaults.error && (
              <p role="alert" className="text-kiwi-danger text-xs">
                {failureText(defaults.error)}
              </p>
            )}
          </div>
        </aside>
        <div
          ref={desk}
          className="paper-desk min-h-0 flex-1 overflow-auto p-4 sm:p-6 print:overflow-visible print:p-0"
        >
          {branding.watermark && logo && (branding.onTest || branding.onKey) && (
            <div className="paper-watermark paper-watermark-every-page" aria-hidden="true">
              <img src={logo} alt="" />
            </div>
          )}
          {data.test.questions.length === 0 && (
            <p className="py-10 text-center text-kiwi-muted text-sm print:hidden">
              {t('tests.noQuestions')}
            </p>
          )}
          {sets.map((set) => (
            <Fragment key={set.setCode ?? 'paper'}>
              {layout.coverPage && <CoverSheet ctx={ctx(set)} />}
              {layout.gridView ? (
                <QuestionSheet ctx={ctx(set)} />
              ) : (
                <QuestionPages ctx={ctx(set)} />
              )}
              {layout.omrSheet && roster.length === 0 && <OmrSheet ctx={ctx(set)} />}
            </Fragment>
          ))}
          {/* Sheets filled in for a class: sets go round in roll number order. */}
          {layout.omrSheet &&
            roster.map((student, i) => {
              const set = sets[i % sets.length] ?? sets[0];
              return set ? <OmrSheet key={`omr-${i}`} ctx={ctx(set)} student={student} /> : null;
            })}
          {layout.answerKey &&
            sets.map((set) => <AnswerKeySheet key={`key-${set.setCode}`} ctx={ctx(set)} />)}
        </div>
      </div>
    </div>
  );
}
