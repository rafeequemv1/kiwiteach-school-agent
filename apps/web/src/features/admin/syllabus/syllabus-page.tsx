import { type ExamSyllabus, type ExamSyllabusDetail, routes } from '@kiwiteach/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { BookMarked } from 'lucide-react';
import { useState } from 'react';
import { t } from '../../../i18n';
import { api } from '../../../lib/api';
import { failureText } from '../../review/errors';
import { AdminLoading, EmptyState, PANEL, ROW_SELECT } from '../admin-kit';
import { ChangesPanel } from './changes-panel';
import { OutOfSyllabusList } from './out-of-syllabus-list';
import { UnitList } from './unit-list';

function Failure({ error }: { error: unknown }) {
  return (
    <p role="alert" className="text-kiwi-danger text-sm">
      {failureText(error)}
    </p>
  );
}

/** Admin > Syllabus: pick an exam and a year; see its topics and their questions. Read-only. */
export function AdminSyllabus() {
  const [asked, setAsked] = useState<string | null>(null);
  const list = useQuery({
    queryKey: ['admin-exam-syllabuses'],
    queryFn: ({ signal }) => api(routes.examSyllabuses, { signal }),
  });
  if (list.isPending) return <AdminLoading>{t('common.loading')}</AdminLoading>;
  if (list.isError) return <Failure error={list.error} />;
  const all = list.data.syllabuses;
  const latestOf = (examId?: string) => {
    const years = all.filter((s) => !examId || s.examId === examId);
    const first = years[0];
    // Without an exam: the first one's current year, or its newest.
    return years.find((s) => s.isCurrent && s.examId === first?.examId) ?? first;
  };
  const picked = all.find((s) => s.id === asked) ?? latestOf();
  if (!picked) return <EmptyState icon={BookMarked}>{t('examSyllabus.none')}</EmptyState>;
  const exams = all.filter((s, i) => all.findIndex((o) => o.examId === s.examId) === i);
  return (
    <div className="grid min-w-0 gap-4">
      <div className="flex flex-wrap items-center gap-3 text-kiwi-muted text-xs">
        <label className="flex min-w-0 items-center gap-2">
          {t('examSyllabus.exam')}
          <select
            className={ROW_SELECT}
            value={picked.examId}
            onChange={(e) => setAsked(latestOf(e.target.value)?.id ?? null)}
          >
            {exams.map((s) => (
              <option key={s.examId} value={s.examId}>
                {s.examName}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-0 items-center gap-2">
          {t('examSyllabus.year')}
          <select
            className={ROW_SELECT}
            value={picked.id}
            onChange={(e) => setAsked(e.target.value)}
          >
            {all
              .filter((s) => s.examId === picked.examId)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.isCurrent ? t('examSyllabus.currentYear', { year: s.year }) : s.year}
                </option>
              ))}
          </select>
        </label>
      </div>
      <Year syllabusId={picked.id} />
    </div>
  );
}

function Year({ syllabusId }: { syllabusId: string }) {
  const detail = useQuery({
    queryKey: ['admin-exam-syllabus', syllabusId],
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => api(routes.examSyllabus, { params: { syllabusId }, signal }),
  });
  if (detail.isPending) return <AdminLoading>{t('common.loading')}</AdminLoading>;
  if (detail.isError) return <Failure error={detail.error} />;
  const { syllabus } = detail.data;
  return (
    <div
      key={syllabus.examId}
      className={`grid min-w-0 gap-4 ${detail.isPlaceholderData ? 'opacity-60' : ''}`}
    >
      <Topics detail={detail.data} />
      <OutOfSyllabusList key={syllabus.id} syllabusId={syllabus.id} year={syllabus.year} />
    </div>
  );
}

function Topics({ detail }: { detail: ExamSyllabusDetail }) {
  const { syllabus, subjects, changes, outOfSyllabus } = detail;
  const [subject, setSubject] = useState('');
  const shown = subjects.filter((s) => !subject || s.name === subject);
  const topics = shown.flatMap((s) => s.units).flatMap((u) => u.topics);
  const tiles = [
    [t('examSyllabus.topics'), topics.length],
    [t('examSyllabus.empty'), topics.filter((x) => x.questions === 0).length],
    [t('examSyllabus.mapped'), syllabus.mapped],
    [t('examSyllabus.unmapped'), syllabus.unmapped],
    [t('examSyllabus.outside'), outOfSyllabus],
  ] as const;
  return (
    <>
      <SourceLine syllabus={syllabus} ncert={topics.filter((x) => x.origin === 'ncert').length} />
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {tiles.map(([label, value]) => (
          <div key={label} className={`${PANEL} grid content-start gap-1 p-4`}>
            <dt className="text-kiwi-muted text-xs">{label}</dt>
            <dd className="font-semibold text-2xl text-kiwi-text">
              {value.toLocaleString('en-IN')}
            </dd>
          </div>
        ))}
      </dl>
      <fieldset className="flex flex-wrap gap-2">
        <legend className="sr-only">{t('examSyllabus.subject')}</legend>
        {['', ...subjects.map((s) => s.name)].map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={name === subject}
            onClick={() => setSubject(name)}
            className="rounded-lg border border-kiwi-border bg-kiwi-surface px-3 py-1.5 font-medium text-kiwi-text text-xs capitalize hover:bg-kiwi-hover aria-pressed:border-brand-600 aria-pressed:ring-1 aria-pressed:ring-brand-600"
          >
            {name || t('examSyllabus.allSubjects')}
          </button>
        ))}
      </fieldset>
      <ChangesPanel changes={changes} subject={subject} />
      <UnitList subjects={shown} />
    </>
  );
}

function SourceLine({ syllabus, ncert }: { syllabus: ExamSyllabus; ncert: number }) {
  return (
    <div className="grid gap-1 text-kiwi-muted text-xs">
      <h2 className="font-semibold text-kiwi-text text-sm">{syllabus.title}</h2>
      <p className="flex flex-wrap gap-x-3 gap-y-1">
        <span>{t('examSyllabus.source', { source: syllabus.source })}</span>
        {syllabus.sourceUrl && (
          <a
            href={syllabus.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="text-kiwi-text underline"
          >
            {t('examSyllabus.official')}
          </a>
        )}
        <span>
          {syllabus.checkedOn
            ? t('examSyllabus.checked', { date: syllabus.checkedOn })
            : t('examSyllabus.notChecked')}
        </span>
      </p>
      {syllabus.note && <p>{syllabus.note}</p>}
      {ncert > 0 && <p>{t('examSyllabus.ncertNote', { count: ncert })}</p>}
    </div>
  );
}
