import { formatExamCode } from '@kiwiteach/shared';
import { MonitorPlay, Plus } from 'lucide-react';
import { t } from '../../i18n';
import { Button, CenteredMessage } from '../../ui';
import { when } from '../online-tests/when';
import { examState, STATE_TONE } from './exam-state';
import { useOnlineExams } from './use-online-exams';

/** The school's online tests, latest opening first. */
export function ExamList({
  schoolId,
  onOpen,
  onNew,
}: {
  schoolId: string;
  onOpen: (examId: string) => void;
  onNew: () => void;
}) {
  const exams = useOnlineExams(schoolId);
  return (
    <div className="mx-auto grid w-full max-w-3xl grid-cols-[minmax(0,1fr)] content-start gap-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-semibold text-xl tracking-tight">{t('section.onlineExams')}</h1>
        <Button className="ml-auto inline-flex items-center gap-1.5" onClick={onNew}>
          <Plus aria-hidden="true" className="size-4" />
          {t('exams.new')}
        </Button>
      </div>
      {exams.isPending ? (
        <CenteredMessage>{t('common.loading')}</CenteredMessage>
      ) : exams.isError ? (
        <CenteredMessage>
          <span className="grid justify-items-center gap-3">
            {t('exams.loadFailed')}
            <Button onClick={() => exams.refetch()}>{t('common.retry')}</Button>
          </span>
        </CenteredMessage>
      ) : exams.data.exams.length === 0 ? (
        <div className="grid justify-items-center gap-3 rounded-2xl border border-kiwi-border border-dashed p-10 text-center">
          <MonitorPlay aria-hidden="true" className="size-8 text-kiwi-muted" />
          <p className="max-w-md text-sm">{t('exams.empty')}</p>
          <Button onClick={onNew}>{t('exams.new')}</Button>
        </div>
      ) : (
        <ul className="grid gap-2">
          {exams.data.exams.map((exam) => {
            const state = examState(exam);
            return (
              <li key={exam.id}>
                <button
                  type="button"
                  onClick={() => onOpen(exam.id)}
                  className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-kiwi-border bg-kiwi-surface px-4 py-3 text-left hover:bg-kiwi-hover"
                >
                  <span className="grid min-w-0 flex-1 gap-0.5">
                    <span className="font-medium">{exam.name}</span>
                    <span className="text-kiwi-muted text-xs">
                      {t('exams.meta', {
                        count: exam.questionCount,
                        duration: exam.durationMinutes,
                        window: `${when(exam.opensAt)} – ${when(exam.closesAt)}`,
                      })}
                    </span>
                    <span className="text-kiwi-muted text-xs">
                      {formatExamCode(exam.code)} ·{' '}
                      {t('exams.counts', { started: exam.started, submitted: exam.submitted })}
                    </span>
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-medium text-xs ${STATE_TONE[state]}`}
                  >
                    {t(`exams.state.${state}`)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
