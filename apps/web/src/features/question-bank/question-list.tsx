import { t } from '../../i18n';
import { Button, QuietButton } from '../../ui';
import { QuestionCard } from './question-card';
import { ReportButtons } from './report-buttons';
import { type BankFilters, useBankQuestions } from './use-bank';

export function QuestionList({
  schoolId,
  filters,
}: {
  schoolId: string;
  filters: BankFilters | null;
}) {
  const list = useBankQuestions(schoolId, filters);
  if (list.isPending) return <p className="text-kiwi-muted text-sm">{t('common.loading')}</p>;
  if (list.isError) {
    return (
      <div className="grid justify-items-start gap-3 text-sm">
        {t('bank.loadFailed')}
        <Button onClick={() => list.refetch()}>{t('common.retry')}</Button>
      </div>
    );
  }
  const total = list.data.pages[0]?.total ?? 0;
  const questions = list.data.pages.flatMap((p) => p.questions);
  const reports = Object.assign({}, ...list.data.pages.map((p) => p.reports)) as Record<
    string,
    string[]
  >;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <p aria-live="polite" className="text-kiwi-muted text-sm">
        {total === 1 ? t('bank.countOne') : t('bank.count', { count: total })}
      </p>
      {questions.length === 0 && <p className="py-6 text-sm">{t('bank.noQuestions')}</p>}
      {questions.map((q, i) => (
        <QuestionCard
          key={q.id}
          question={q}
          number={i + 1}
          footer={<ReportButtons schoolId={schoolId} question={q} reported={reports[q.id] ?? []} />}
        />
      ))}
      {list.hasNextPage && (
        <QuietButton
          className="justify-self-center"
          disabled={list.isFetchingNextPage}
          onClick={() => list.fetchNextPage()}
        >
          {list.isFetchingNextPage ? t('common.loading') : t('bank.loadMore')}
        </QuietButton>
      )}
    </div>
  );
}
