import { ApiCallError, type ResultsRelease } from '@kiwiteach/shared';
import { type FormEvent, useState } from 'react';
import { errorMessage, t } from '../../i18n';
import { Button, CenteredMessage, QuietButton } from '../../ui';
import { useClassTests } from '../class-tests/use-class-tests';
import { SELECT } from '../question-bank/chapter-picker';
import { UpgradeLink } from '../settings/upgrade-link';
import { ClassChoice } from './class-choice';
import { DEFAULT_RULES, ExamRulesFields } from './exam-rules';
import { useCreateExam } from './use-online-exams';

const BOX = 'h-10 w-full rounded-lg border border-kiwi-border-strong bg-kiwi-surface px-3 text-sm';
const LABEL = 'grid gap-1.5 text-sm font-medium';

/** Unix seconds ↔ the value of a datetime-local input, in this device's time zone. */
export function toLocalInput(seconds: number): string {
  const d = new Date(seconds * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export function fromLocalInput(value: string): number {
  return Math.floor(new Date(value).getTime() / 1000);
}

/** Next five-minute mark, so a new test opens at a tidy time. */
function nextSlot(): number {
  const step = 300;
  return Math.ceil(Date.now() / 1000 / step) * step;
}

/** Publish a class test online: when it opens and closes, time allowed, marking, results. */
export function ExamCreator({
  schoolId,
  onDone,
  onCancel,
  onMakeTest,
}: {
  schoolId: string;
  onDone: (examId: string, skipped: number) => void;
  onCancel: () => void;
  onMakeTest: () => void;
}) {
  const tests = useClassTests(schoolId);
  const create = useCreateExam(schoolId);
  const [testId, setTestId] = useState('');
  const [name, setName] = useState('');
  const [opens, setOpens] = useState(() => toLocalInput(nextSlot()));
  const [closes, setCloses] = useState(() => toLocalInput(nextSlot() + 2 * 3600));
  const [duration, setDuration] = useState(60);
  const [right, setRight] = useState(4);
  const [wrong, setWrong] = useState(1);
  const [shuffle, setShuffle] = useState(true);
  const [shuffleOptions, setShuffleOptions] = useState(false);
  const [results, setResults] = useState<ResultsRelease>('after_close');
  const [classIds, setClassIds] = useState<string[]>([]);
  const [rules, setRules] = useState(DEFAULT_RULES);

  if (tests.isPending) return <CenteredMessage>{t('common.loading')}</CenteredMessage>;
  if (tests.isError) return <CenteredMessage>{t('tests.loadFailed')}</CenteredMessage>;
  // Written papers are marked by hand, so they cannot be online exams (the API refuses them too).
  const list = tests.data.tests.filter(
    (test) => test.questionCount > 0 && test.paperKind !== 'written',
  );
  const writtenLeftOut = tests.data.tests.some((test) => test.paperKind === 'written');

  function pick(id: string) {
    setTestId(id);
    const test = list.find((x) => x.id === id);
    if (!test) return;
    setName(test.name);
    // About a minute a question, as in NEET.
    setDuration(Math.min(300, Math.max(5, test.questionCount)));
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    create.mutate(
      {
        testId,
        name,
        opensAt: fromLocalInput(opens),
        closesAt: fromLocalInput(closes),
        durationMinutes: duration,
        marksCorrect: right,
        marksWrong: wrong,
        shuffle,
        shuffleOptions,
        results,
        classIds,
        ...rules,
      },
      { onSuccess: (data) => onDone(data.exam.id, data.skipped) },
    );
  }

  const error = create.error;
  const details = error instanceof ApiCallError ? Object.values(error.details ?? {}).flat() : [];
  const message =
    error instanceof ApiCallError
      ? (details[0] ?? errorMessage(error.code) ?? t('error.generic'))
      : error
        ? t('error.generic')
        : null;

  return (
    <form
      onSubmit={submit}
      className="mx-auto grid w-full max-w-2xl grid-cols-[minmax(0,1fr)] content-start gap-5 p-4 sm:p-6"
    >
      <h1 className="font-semibold text-xl tracking-tight">{t('exams.new')}</h1>
      {list.length === 0 ? (
        <div className="grid justify-items-start gap-3 rounded-2xl border border-kiwi-border border-dashed p-6">
          <p className="text-sm">{t('exams.noTests')}</p>
          <Button type="button" onClick={onMakeTest}>
            {t('exams.makeTest')}
          </Button>
        </div>
      ) : (
        <>
          <label className={LABEL}>
            {t('exams.fromTest')}
            <select
              className={`${SELECT} h-10 w-full`}
              value={testId}
              onChange={(e) => pick(e.target.value)}
              required
            >
              <option value="">{t('exams.pickTest')}</option>
              {list.map((test) => (
                <option key={test.id} value={test.id}>
                  {test.name} ({test.questionCount})
                </option>
              ))}
            </select>
            {writtenLeftOut && (
              <span className="font-normal text-kiwi-muted text-xs">
                {t('written.examSkipped')}
              </span>
            )}
          </label>
          <label className={LABEL}>
            {t('exams.name')}
            <input
              className={BOX}
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={200}
              required
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={LABEL}>
              {t('exams.opens')}
              <input
                type="datetime-local"
                className={BOX}
                value={opens}
                onChange={(e) => setOpens(e.target.value)}
                required
              />
            </label>
            <label className={LABEL}>
              {t('exams.closes')}
              <input
                type="datetime-local"
                className={BOX}
                value={closes}
                min={opens}
                onChange={(e) => setCloses(e.target.value)}
                required
              />
            </label>
          </div>
          <label className={LABEL}>
            {t('exams.duration')}
            <input
              type="number"
              className={`${BOX} max-w-40`}
              min={5}
              max={300}
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
              required
            />
            <span className="font-normal text-kiwi-muted">{t('exams.durationHint')}</span>
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={LABEL}>
              {t('exams.marksCorrect')}
              <input
                type="number"
                className={BOX}
                min={1}
                max={10}
                value={right}
                onChange={(e) => setRight(Number(e.target.value))}
              />
            </label>
            <label className={LABEL}>
              {t('exams.marksWrong')}
              <input
                type="number"
                className={BOX}
                min={0}
                max={10}
                value={wrong}
                onChange={(e) => setWrong(Number(e.target.value))}
              />
            </label>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-brand-600"
              checked={shuffle}
              onChange={(e) => setShuffle(e.target.checked)}
            />
            {t('exams.shuffle')}
          </label>
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              className="mt-0.5 size-4 accent-brand-600"
              checked={shuffleOptions}
              onChange={(e) => setShuffleOptions(e.target.checked)}
            />
            <span className="grid gap-0.5">
              {t('exams.shuffleOptions')}
              <span className="text-kiwi-muted text-xs">{t('exams.shuffleOptionsHint')}</span>
            </span>
          </label>
          <fieldset className="grid gap-2">
            <legend className="mb-1 font-medium text-sm">{t('exams.results')}</legend>
            {(['after_close', 'on_submit'] as const).map((mode) => (
              <label key={mode} className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="results"
                  className="size-4 accent-brand-600"
                  checked={results === mode}
                  onChange={() => setResults(mode)}
                />
                {t(`exams.results.${mode}`)}
              </label>
            ))}
          </fieldset>
          <ExamRulesFields value={rules} onChange={setRules} />
          <ClassChoice schoolId={schoolId} value={classIds} onChange={setClassIds} />
          {message && (
            <p role="alert" className="text-kiwi-danger text-sm">
              {message}
            </p>
          )}
          <UpgradeLink error={error} />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={create.isPending || !testId}>
              {t(create.isPending ? 'exams.publishing' : 'exams.publish')}
            </Button>
            <QuietButton type="button" onClick={onCancel}>
              {t('common.cancel')}
            </QuietButton>
          </div>
        </>
      )}
    </form>
  );
}
