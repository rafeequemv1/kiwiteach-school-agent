import type { PaperLayout } from '@kiwiteach/shared';
import { Printer } from 'lucide-react';
import { useRef, useState } from 'react';
import { t } from '../../../i18n';
import { Button, QuietButton } from '../../../ui';
import { TESTS_PATH } from '../../class-tests/paths';
import { buildSet } from '../../class-tests/print/paper-model';
import { QuestionPages } from '../../class-tests/print/paper-pages';
import { PAPER_MM } from '../../class-tests/print/paper-style';
import {
  type PaperData,
  useSavePaperLayout,
  useTestPaper,
} from '../../class-tests/print/use-paper';
import { WrittenQuestionList } from '../../class-tests/written-test';
import { logoUrl } from '../../settings/use-settings-extras';
import { usePath } from '../../shell/route';
import { TOOL_BUTTON } from './print';
import { useFitZoom } from './use-fit-zoom';
import '../../class-tests/print/paper.css';

/**
 * A test the assistant made, in the Paper pane: the question paper as it
 * prints (two columns by default, as the old paper preview), a one or two
 * column switch saved with the test's layout, and links to the test and its
 * print page.
 */
export function PaneTest({
  schoolId,
  testId,
  onClose,
}: {
  schoolId: string;
  testId: string;
  onClose: () => void;
}) {
  const paper = useTestPaper(schoolId, testId);
  const [, navigate] = usePath();
  const data = paper.data;
  const written = data?.test.paperKind === 'written';
  const count = data ? (written ? data.test.written.length : data.test.questions.length) : 0;
  return (
    <section className="mx-auto grid w-full min-w-0 gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="grid min-w-0 flex-1">
          <h2 className="truncate font-semibold text-[14px]">
            {data?.test.name ?? t('common.loading')}
          </h2>
          {data && <p className="text-[11px] text-kiwi-muted">{t('agent.madeTest', { count })}</p>}
        </div>
        <button
          type="button"
          className={TOOL_BUTTON}
          onClick={() => navigate(`${TESTS_PATH}/${schoolId}/${testId}/print`)}
        >
          <Printer aria-hidden="true" className="size-4" />
          {t('tests.print')}
        </button>
        <Button onClick={() => navigate(`${TESTS_PATH}/${schoolId}/${testId}`)}>
          {t('agent.openTest')}
        </Button>
      </div>
      {paper.isError && <p className="text-kiwi-muted text-sm">{t('tests.notFound')}</p>}
      {data &&
        (written ? (
          <WrittenQuestionList
            questions={data.test.written}
            subject={data.test.subject}
            answers={false}
          />
        ) : (
          <PanePaper schoolId={schoolId} testId={testId} data={data} />
        ))}
      <QuietButton className="justify-self-start" onClick={onClose}>
        {t('agent.closeTest')}
      </QuietButton>
    </section>
  );
}

/** The paper's pages, shrunk to the pane's width, with the column switch. */
function PanePaper({
  schoolId,
  testId,
  data,
}: {
  schoolId: string;
  testId: string;
  data: PaperData;
}) {
  const [layout, setLayout] = useState<PaperLayout>(data.layout);
  const save = useSavePaperLayout(schoolId, testId);
  const desk = useRef<HTMLElement>(null);
  const zoom = useFitZoom(desk, PAPER_MM[layout.paperSize].w);
  const set = buildSet(data.test.questions, undefined, layout);
  const columns = (n: 1 | 2) => {
    const next = { ...layout, columns: n };
    setLayout(next);
    save.mutate(next);
  };
  return (
    <>
      <div className="flex items-center gap-2 text-[12px]">
        <span className="text-kiwi-muted">{t('paper.columns')}</span>
        {([1, 2] as const).map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={layout.columns === n}
            onClick={() => columns(n)}
            className={
              layout.columns === n
                ? `${TOOL_BUTTON} border-brand-500! bg-brand-500/15! text-brand-700!`
                : TOOL_BUTTON
            }
          >
            {t(n === 2 ? 'paper.columns.2' : 'paper.columns.1')}
          </button>
        ))}
      </div>
      <section
        ref={desk}
        aria-label={t('agent.paperTest')}
        className="paper-desk min-w-0 overflow-hidden rounded-xl p-3"
      >
        <div style={{ zoom }}>
          <QuestionPages
            ctx={{
              layout,
              branding: data.branding,
              schoolName: data.schoolName,
              logo: data.logoVersion ? logoUrl(schoolId, data.logoVersion) : null,
              examName: layout.examName || data.test.name,
              set,
              meta: data.questionMeta,
            }}
          />
        </div>
      </section>
    </>
  );
}
