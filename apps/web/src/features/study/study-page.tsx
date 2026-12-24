import {
  STUDY_EXAMS,
  type StudyCatalog,
  type StudyExam,
  type StudyProgress,
} from '@kiwiteach/shared';
import type { ReactNode } from 'react';
import { t } from '../../i18n';
import { Button, CenteredMessage } from '../../ui';
import { failureText } from '../review/errors';
import { type StatusMap, statusMap } from './study-model';
import { useStudy } from './use-study';

export const CARD = 'rounded-2xl border border-kiwi-border bg-kiwi-surface';
export const START =
  'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-brand-600 px-3.5 py-2 font-semibold text-sm text-white hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-brand-600 focus-visible:outline-offset-2';
export const START_QUIET =
  'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-kiwi-border-strong bg-kiwi-surface px-3.5 py-2 font-semibold text-kiwi-text text-sm hover:bg-kiwi-hover focus-visible:outline-2 focus-visible:outline-brand-600 focus-visible:outline-offset-2';
export const TEXT_LINK =
  'rounded font-semibold text-brand-700 text-sm underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-brand-600 dark:text-brand-500';

export interface StudyData {
  exam: StudyExam;
  progress: StudyProgress;
  catalog: StudyCatalog;
  status: StatusMap;
}

/** The frame of every student page: its title, the exam switch, and the content once loaded. */
export function StudyPage({
  title,
  intro,
  children,
}: {
  title: string | ((data: StudyData) => string);
  intro?: string;
  children: (data: StudyData) => ReactNode;
}) {
  const { exam, pick, progress, catalog } = useStudy();
  const failed = progress.error ?? catalog.error;
  if (failed) {
    return (
      <CenteredMessage>
        <span role="alert" className="grid justify-items-center gap-3">
          {failureText(failed)}
          <Button
            onClick={() => {
              void progress.refetch();
              void catalog.refetch();
            }}
          >
            {t('common.retry')}
          </Button>
        </span>
      </CenteredMessage>
    );
  }
  if (!exam || !progress.data || !catalog.data) {
    return <CenteredMessage>{t('common.loading')}</CenteredMessage>;
  }
  const data: StudyData = {
    exam,
    progress: progress.data,
    catalog: catalog.data,
    status: statusMap(progress.data.attempts, exam),
  };
  return (
    <div className="mx-auto grid w-full max-w-5xl grid-cols-[minmax(0,1fr)] content-start gap-6 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-semibold text-2xl tracking-tight">
          {typeof title === 'string' ? title : title(data)}
        </h1>
        <ExamSwitch exam={exam} onPick={pick} />
        {intro && <p className="w-full max-w-2xl text-kiwi-muted text-sm">{intro}</p>}
      </div>
      {children(data)}
    </div>
  );
}

function ExamSwitch({ exam, onPick }: { exam: StudyExam; onPick: (exam: StudyExam) => void }) {
  return (
    <fieldset className="flex rounded-xl border border-kiwi-border bg-kiwi-surface p-1">
      <legend className="sr-only">{t('study.exam')}</legend>
      {STUDY_EXAMS.map((id) => (
        <button
          key={id}
          type="button"
          aria-pressed={exam === id}
          onClick={() => onPick(id)}
          className={`rounded-lg px-3 py-1.5 font-semibold text-sm focus-visible:outline-2 focus-visible:outline-brand-600 ${
            exam === id
              ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
              : 'text-kiwi-text-2 hover:bg-kiwi-hover'
          }`}
        >
          {t(`study.exam.${id}`)}
        </button>
      ))}
    </fieldset>
  );
}
