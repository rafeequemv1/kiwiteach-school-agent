import { useState } from 'react';
import { Dialog } from '../../../dialog';
import { t } from '../../../i18n';
import { Button, QuietButton } from '../../../ui';
import { useClassTests } from '../../class-tests/use-class-tests';
import { SELECT } from '../chapter-picker';
import { useAddOwnToTest } from './use-own-questions';

/** Pick one of the school's class tests and add the chosen own questions at its end. */
export function AddToTestDialog({
  schoolId,
  questionIds,
  onClose,
}: {
  schoolId: string;
  questionIds: string[];
  onClose: () => void;
}) {
  const tests = useClassTests(schoolId);
  const add = useAddOwnToTest(schoolId);
  const [testId, setTestId] = useState('');
  // Own questions are multiple choice: written papers cannot take them.
  const list = (tests.data?.tests ?? []).filter((x) => x.paperKind !== 'written');
  return (
    <Dialog label={t('own.addToTest')} onClose={onClose}>
      <div className="grid w-full max-w-md gap-4 rounded-2xl border border-kiwi-border bg-kiwi-surface p-5 text-kiwi-text shadow-raised">
        <h2 className="font-semibold">{t('own.addCount', { count: questionIds.length })}</h2>
        {tests.isPending ? (
          <p className="text-kiwi-muted text-sm">{t('common.loading')}</p>
        ) : list.length === 0 ? (
          <p className="text-kiwi-muted text-sm">{t('own.noTests')}</p>
        ) : (
          <label className="grid gap-1 text-kiwi-muted text-xs">
            {t('own.pickTest')}
            <select
              className={`${SELECT} w-full`}
              value={testId}
              onChange={(e) => setTestId(e.target.value)}
            >
              <option value="">—</option>
              {list.map((test) => (
                <option key={test.id} value={test.id}>
                  {test.name} ({test.questionCount})
                </option>
              ))}
            </select>
          </label>
        )}
        {add.data && (
          <p role="status" className="text-emerald-700 text-sm dark:text-emerald-400">
            {t('own.added', { added: add.data.added, total: add.data.questionCount })}
          </p>
        )}
        {add.error && (
          <p role="alert" className="text-rose-600 text-sm">
            {t('error.generic')}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <QuietButton type="button" onClick={onClose}>
            {add.data ? t('own.close') : t('review.cancel')}
          </QuietButton>
          {!add.data && (
            <Button
              type="button"
              disabled={!testId || add.isPending}
              onClick={() => add.mutate({ testId, questionIds })}
            >
              {t('own.add')}
            </Button>
          )}
        </div>
      </div>
    </Dialog>
  );
}
