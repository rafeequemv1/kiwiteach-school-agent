import { FileText, Plus } from 'lucide-react';
import { t } from '../../i18n';
import { Button, CenteredMessage } from '../../ui';
import { useClassTests } from './use-class-tests';

export const shortDate = (seconds: number) =>
  new Date(seconds * 1000).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

/** The school's class tests, newest change first. */
export function TestList({
  schoolId,
  onOpen,
  onNew,
}: {
  schoolId: string;
  onOpen: (testId: string) => void;
  onNew: () => void;
}) {
  const tests = useClassTests(schoolId);
  return (
    <div className="mx-auto grid w-full max-w-3xl grid-cols-[minmax(0,1fr)] content-start gap-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-semibold text-xl tracking-tight">{t('section.paperTests')}</h1>
        <Button className="ml-auto inline-flex items-center gap-1.5" onClick={onNew}>
          <Plus aria-hidden="true" className="size-4" />
          {t('tests.new')}
        </Button>
      </div>
      {tests.isPending ? (
        <CenteredMessage>{t('common.loading')}</CenteredMessage>
      ) : tests.isError ? (
        <CenteredMessage>
          <span className="grid justify-items-center gap-3">
            {t('tests.loadFailed')}
            <Button onClick={() => tests.refetch()}>{t('common.retry')}</Button>
          </span>
        </CenteredMessage>
      ) : tests.data.tests.length === 0 ? (
        <div className="grid justify-items-center gap-3 rounded-2xl border border-kiwi-border border-dashed p-10 text-center">
          <FileText aria-hidden="true" className="size-8 text-kiwi-muted" />
          <p className="text-sm">{t('tests.empty')}</p>
          <Button onClick={onNew}>{t('tests.new')}</Button>
        </div>
      ) : (
        <ul className="grid gap-2">
          {tests.data.tests.map((test) => (
            <li key={test.id}>
              <button
                type="button"
                onClick={() => onOpen(test.id)}
                className="grid w-full gap-0.5 rounded-xl border border-kiwi-border bg-kiwi-surface px-4 py-3 text-left hover:bg-kiwi-hover"
              >
                <span className="font-medium">{test.name}</span>
                <span className="text-kiwi-muted text-xs">
                  {t('tests.meta', {
                    count: test.questionCount,
                    date: shortDate(test.updatedAt),
                    by: test.createdBy ?? t('tests.someone'),
                  })}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
