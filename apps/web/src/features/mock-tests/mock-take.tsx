import { t } from '../../i18n';
import { Button, CenteredMessage } from '../../ui';
import { failureText } from '../review/errors';
import { MockRunner } from './mock-runner';
import { useMockPaper } from './use-mock-tests';

/** Loads a mock test's paper and runs it full page. */
export function MockTake({
  testId,
  onDone,
  onBack,
}: {
  testId: string;
  onDone: (attemptId: string) => void;
  onBack: () => void;
}) {
  const paper = useMockPaper(testId);
  if (paper.isPending) return <CenteredMessage>{t('common.loading')}</CenteredMessage>;
  if (paper.isError) {
    return (
      <CenteredMessage>
        <span className="grid justify-items-center gap-3">
          {failureText(paper.error)}
          <Button onClick={onBack}>{t('mock.back')}</Button>
        </span>
      </CenteredMessage>
    );
  }
  return <MockRunner paper={paper.data} onDone={onDone} />;
}
