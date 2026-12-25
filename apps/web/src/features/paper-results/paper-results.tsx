import type { Marking, PaperResultsResponse } from '@kiwiteach/shared';
import { ArrowLeft, Download, FileSpreadsheet, ScanLine } from 'lucide-react';
import { useState } from 'react';
import { t } from '../../i18n';
import { CenteredMessage, QuietButton } from '../../ui';
import { DARK_BUTTON, LIGHT_BUTTON, PAGE, PageHeader, Panel } from '../../workspace';
import { SELECT } from '../question-bank/chapter-picker';
import { failureText } from '../review/errors';
import { useClasses } from '../students/use-students';
import { downloadText } from './download';
import { templateCsv } from './responses-file';
import { QuestionStats, ResultsTable, Summary } from './results-tables';
import { ScanReview } from './scan-review';
import { UploadDialog } from './upload-dialog';
import { usePaperResults, useResultSettings } from './use-paper-results';

/**
 * Results of a printed test (decision 0020), the old app's "Upload OMR"
 * and results summary: grading settings, spreadsheet upload, scanning
 * filled sheets, every sheet with its score, and how each question went.
 */
export function PaperResults({
  schoolId,
  testId,
  onBack,
}: {
  schoolId: string;
  testId: string;
  onBack: () => void;
}) {
  const results = usePaperResults(schoolId, testId);
  const [mode, setMode] = useState<'upload' | 'scan' | null>(null);
  if (results.isPending) return <CenteredMessage>{t('common.loading')}</CenteredMessage>;
  if (results.isError) return <CenteredMessage>{t('tests.notFound')}</CenteredMessage>;
  const data = results.data;
  const back = (
    <QuietButton className="inline-flex items-center gap-1" onClick={onBack}>
      <ArrowLeft aria-hidden="true" className="size-4" />
      {t('tests.back')}
    </QuietButton>
  );
  if (mode === 'scan') {
    return <ScanReview schoolId={schoolId} data={data} onDone={() => setMode(null)} back={back} />;
  }
  return (
    <div className={PAGE}>
      <PageHeader
        title={t('omr.title', { name: data.test.name })}
        subtitle={t('omr.subtitle')}
        actions={
          <>
            {back}
            <button
              type="button"
              className={LIGHT_BUTTON}
              onClick={() =>
                downloadText(
                  `${data.test.name} responses.csv`,
                  templateCsv(data.test.questionCount, data.test.sets.length > 0),
                )
              }
            >
              <Download aria-hidden="true" className="size-4" />
              {t('omr.template')}
            </button>
            <button type="button" className={LIGHT_BUTTON} onClick={() => setMode('upload')}>
              <FileSpreadsheet aria-hidden="true" className="size-4" />
              {t('omr.uploadSheet')}
            </button>
            <button type="button" className={DARK_BUTTON} onClick={() => setMode('scan')}>
              <ScanLine aria-hidden="true" className="size-4" />
              {t('omr.scan')}
            </button>
          </>
        }
      />
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        <div className="mx-auto grid w-full max-w-6xl gap-4">
          <GradingPanel schoolId={schoolId} data={data} />
          {data.test.unmarked.length > 0 && (
            <p role="status" className="rounded-md bg-amber-500/10 px-3 py-2 text-sm">
              {t('omr.unmarkedNote', { numbers: data.test.unmarked.join(', ') })}
            </p>
          )}
          {data.results.length === 0 ? (
            <p className="rounded-md border border-kiwi-border border-dashed bg-kiwi-surface p-8 text-center text-kiwi-muted text-sm">
              {data.test.questionCount === 0 ? t('tests.noQuestions') : t('omr.empty')}
            </p>
          ) : (
            <>
              <Summary data={data} />
              <ResultsTable schoolId={schoolId} data={data} />
              <QuestionStats data={data} />
            </>
          )}
        </div>
      </div>
      {mode === 'upload' && (
        <UploadDialog schoolId={schoolId} data={data} onClose={() => setMode(null)} />
      )}
    </div>
  );
}

const NUMBER = 'h-8 w-20 rounded-md border border-kiwi-border bg-kiwi-surface px-2 text-sm';

/** The class sheets are matched in, and marks for right, wrong and blank answers. */
function GradingPanel({ schoolId, data }: { schoolId: string; data: PaperResultsResponse }) {
  const classes = useClasses(schoolId);
  const save = useResultSettings(schoolId, data.test.id);
  const [classId, setClassId] = useState(data.classId ?? '');
  const [marking, setMarking] = useState<Marking>(data.marking);
  const changed =
    classId !== (data.classId ?? '') || JSON.stringify(marking) !== JSON.stringify(data.marking);
  const mark = (field: keyof Marking, label: string) => (
    <label className="grid gap-1 text-kiwi-muted text-xs">
      {label}
      <input
        type="number"
        step="0.25"
        min={-20}
        max={20}
        className={NUMBER}
        value={marking[field]}
        onChange={(e) => setMarking({ ...marking, [field]: Number(e.target.value) })}
      />
    </label>
  );
  return (
    <Panel title={t('omr.grading')}>
      <div className="flex flex-wrap items-end gap-4 p-3">
        <label className="grid gap-1 text-kiwi-muted text-xs">
          {t('omr.class')}
          <select className={SELECT} value={classId} onChange={(e) => setClassId(e.target.value)}>
            <option value="">{t('omr.wholeSchool')}</option>
            {classes.data?.classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        {mark('correct', t('omr.marksCorrect'))}
        {mark('wrong', t('omr.marksWrong'))}
        {mark('blank', t('omr.marksBlank'))}
        <button
          type="button"
          className={DARK_BUTTON}
          disabled={!changed || save.isPending}
          onClick={() => save.mutate({ classId: classId || null, marking })}
        >
          {save.isPending ? t('omr.regrading') : t('omr.saveGrading')}
        </button>
        <p className="basis-full text-kiwi-muted text-xs">
          {data.test.sets.length > 0
            ? t('omr.setsNote', { sets: data.test.sets.join(', ') })
            : t('omr.noSetsNote')}
        </p>
        {save.error && (
          <p role="alert" className="basis-full text-kiwi-danger text-xs">
            {failureText(save.error)}
          </p>
        )}
      </div>
    </Panel>
  );
}
