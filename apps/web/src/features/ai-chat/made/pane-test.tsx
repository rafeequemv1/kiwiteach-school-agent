import { Printer } from 'lucide-react';
import { t } from '../../../i18n';
import { Button } from '../../../ui';
import { TESTS_PATH } from '../../class-tests/paths';
import { useTestPaper } from '../../class-tests/print/use-paper';
import { useRenameTest } from '../../class-tests/use-class-tests';
import { WrittenQuestionList } from '../../class-tests/written-test';
import { failureText } from '../../review/errors';
import { usePath } from '../../shell/route';
import { PanePaper } from './pane-paper';
import { PaperSkeleton } from './paper-skeleton';
import { TOOL_BUTTON } from './print';

/**
 * A test the assistant made, in the Paper pane: its name (type to rename), the
 * question paper as it prints with its editing tools (pane-paper.tsx), and
 * links to the test and its print page.
 */
export function PaneTest({ schoolId, testId }: { schoolId: string; testId: string }) {
  const paper = useTestPaper(schoolId, testId);
  const rename = useRenameTest(schoolId, testId);
  const [, navigate] = usePath();
  const data = paper.data;
  const written = data?.test.paperKind === 'written';
  const count = data ? (written ? data.test.written.length : data.test.questions.length) : 0;
  const print = () => navigate(`${TESTS_PATH}/${schoolId}/${testId}/print`);
  return (
    <section className="mx-auto grid w-full min-w-0 gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="grid min-w-0 flex-1">
          {data ? (
            <input
              key={data.test.name}
              aria-label={t('tests.name')}
              title={t('tests.name')}
              defaultValue={data.test.name}
              maxLength={200}
              onBlur={(e) => {
                const name = e.target.value.trim();
                if (name && name !== data.test.name) rename.mutate(name);
              }}
              onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
              className="-ml-1 w-full truncate rounded-md bg-transparent px-1 font-semibold text-[14px] hover:bg-kiwi-hover focus:bg-kiwi-surface"
            />
          ) : (
            <h2 className="truncate font-semibold text-[14px]">{t('common.loading')}</h2>
          )}
          {data && <p className="text-[11px] text-kiwi-muted">{t('agent.madeTest', { count })}</p>}
        </div>
        <button type="button" className={TOOL_BUTTON} onClick={print}>
          <Printer aria-hidden="true" className="size-4" />
          {t('tests.print')}
        </button>
        <Button onClick={() => navigate(`${TESTS_PATH}/${schoolId}/${testId}`)}>
          {t('agent.openTest')}
        </Button>
      </div>
      {rename.error && (
        <p role="alert" className="text-kiwi-danger text-xs">
          {failureText(rename.error)}
        </p>
      )}
      {paper.isPending && <PaperSkeleton label={t('agent.paper.loading')} />}
      {paper.isError && !data && (
        <div role="alert" className="grid justify-items-start gap-2 text-sm">
          <p>{failureText(paper.error) ?? t('tests.notFound')}</p>
          <Button onClick={() => paper.refetch()}>{t('common.retry')}</Button>
        </div>
      )}
      {data &&
        (written ? (
          <WrittenQuestionList
            questions={data.test.written}
            subject={data.test.subject}
            answers={false}
          />
        ) : (
          <PanePaper
            schoolId={schoolId}
            testId={testId}
            data={data}
            loading={paper.isFetching}
            onPrint={print}
          />
        ))}
    </section>
  );
}
