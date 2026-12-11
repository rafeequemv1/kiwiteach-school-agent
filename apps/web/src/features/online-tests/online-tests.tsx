import { ExamCode, formatExamCode, normalizeExamCode } from '@kiwiteach/shared';
import { type FormEvent, useState } from 'react';
import { t } from '../../i18n';
import { Button, CenteredMessage, Field } from '../../ui';
import { usePath } from '../shell/route';
import { CodeGate } from './code-gate';
import { ExamReview } from './exam-review';
import { TAKE_PATH, takeTarget } from './paths';
import { useAssignedExams, useMyExams } from './use-online-tests';
import { when } from './when';

/**
 * Students' Online Tests: /app/online-tests to enter a code and see past tests,
 * /app/online-tests/<code> for a test's lobby and result, …/review to go
 * through answers. The test itself (…/take) is full page; see app-shell.tsx.
 */
export function OnlineTests() {
  const [path, navigate] = usePath();
  const target = takeTarget(path);
  if (target?.view === 'review') {
    return (
      <ExamReview
        code={target.code}
        attempt={target.attempt}
        onBack={() => navigate(`${TAKE_PATH}/${target.code}`)}
      />
    );
  }
  if (target) {
    return (
      <CodeGate
        key={target.code}
        code={target.code}
        onTake={() => navigate(`${TAKE_PATH}/${target.code}/take`)}
        onReview={(n) => navigate(`${TAKE_PATH}/${target.code}/review${n ? `/${n}` : ''}`)}
        onBack={() => navigate(TAKE_PATH)}
      />
    );
  }
  return <Home onOpen={(code) => navigate(`${TAKE_PATH}/${code}`)} />;
}

function Home({ onOpen }: { onOpen: (code: string) => void }) {
  const mine = useMyExams();
  const [code, setCode] = useState('');
  const [invalid, setInvalid] = useState(false);

  function submit(e: FormEvent) {
    e.preventDefault();
    const clean = normalizeExamCode(code);
    if (!ExamCode.safeParse(clean).success) {
      setInvalid(true);
      return;
    }
    onOpen(clean);
  }

  return (
    <div className="mx-auto grid w-full max-w-3xl grid-cols-[minmax(0,1fr)] content-start gap-6 p-4 sm:p-6">
      <h1 className="font-semibold text-xl tracking-tight">{t('section.onlineTests')}</h1>
      <form
        onSubmit={submit}
        noValidate
        className="grid gap-3 rounded-2xl border border-kiwi-border bg-kiwi-surface p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end sm:p-5"
      >
        <Field
          label={t('take.enterCodeAny')}
          hint={t('take.codeHint')}
          errors={invalid ? [t('take.badCode')] : []}
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
            setInvalid(false);
          }}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={16}
          placeholder="K7Q2M-9X4TP"
        />
        <Button type="submit" className="sm:mb-7">
          {t('take.open')}
        </Button>
      </form>

      <Assigned onOpen={onOpen} />

      <section className="grid gap-3">
        <h2 className="font-semibold">{t('take.mine')}</h2>
        {mine.isPending ? (
          <CenteredMessage>{t('common.loading')}</CenteredMessage>
        ) : mine.isError ? (
          <CenteredMessage>
            <span className="grid justify-items-center gap-3">
              {t('take.loadFailed')}
              <Button onClick={() => mine.refetch()}>{t('common.retry')}</Button>
            </span>
          </CenteredMessage>
        ) : mine.data.exams.length === 0 ? (
          <p className="text-kiwi-muted text-sm">{t('take.none')}</p>
        ) : (
          <ul className="grid gap-2">
            {mine.data.exams.map(({ exam, attempt }) => (
              <li key={exam.id}>
                <button
                  type="button"
                  onClick={() => onOpen(exam.code)}
                  className="flex w-full flex-wrap items-center gap-x-3 gap-y-0.5 rounded-xl border border-kiwi-border bg-kiwi-surface px-4 py-3 text-left hover:bg-kiwi-hover"
                >
                  <span className="grid min-w-0 flex-1 gap-0.5">
                    <span className="font-medium">{exam.name}</span>
                    <span className="text-kiwi-muted text-xs">
                      {t('take.by', { school: exam.schoolName })} · {when(attempt.startedAt)} ·{' '}
                      {formatExamCode(exam.code)}
                    </span>
                  </span>
                  <span className="font-semibold text-sm tabular-nums">
                    {attempt.result
                      ? `${attempt.result.score}/${attempt.result.maxScore}`
                      : attempt.status === 'in_progress' && attempt.deadline > mine.data.now
                        ? t('take.continue')
                        : '—'}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/** Tests set for this student's classes that they have not started yet. */
function Assigned({ onOpen }: { onOpen: (code: string) => void }) {
  const assigned = useAssignedExams();
  if (!assigned.data || assigned.data.exams.length === 0) return null;
  const { exams, now } = assigned.data;
  return (
    <section className="grid gap-3">
      <h2 className="font-semibold">{t('take.assigned')}</h2>
      <ul className="grid gap-2">
        {exams.map((exam) => (
          <li key={exam.id}>
            <button
              type="button"
              onClick={() => onOpen(exam.code)}
              className="flex w-full flex-wrap items-center gap-x-3 gap-y-0.5 rounded-xl border border-brand-500/40 bg-kiwi-surface px-4 py-3 text-left hover:bg-kiwi-hover"
            >
              <span className="grid min-w-0 flex-1 gap-0.5">
                <span className="font-medium">{exam.name}</span>
                <span className="text-kiwi-muted text-xs">
                  {t('take.by', { school: exam.schoolName })} · {formatExamCode(exam.code)}
                </span>
              </span>
              <span className="font-semibold text-brand-700 text-sm dark:text-brand-500">
                {exam.opensAt <= now
                  ? t('take.assignedOpen')
                  : t('take.assignedOpens', { when: when(exam.opensAt) })}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
