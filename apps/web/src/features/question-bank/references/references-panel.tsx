import { useState } from 'react';
import { t } from '../../../i18n';
import { CenteredMessage, QuietButton } from '../../../ui';
import { DARK_BUTTON } from '../../../workspace';
import { SELECT } from '../chapter-picker';
import { RefCard } from './ref-card';
import { RefImport } from './ref-import';
import { type RefFilters, useRefFacets, useRefList } from './use-references';

const STATUSES = ['all', 'not_promoted', 'promoted'] as const;

/**
 * The operators' reference question bank (the old Reference Questions
 * manager): source-paper questions by exam, year and subject; import, edit,
 * tag, promote into the question bank, or draft a similar question with AI.
 */
export function ReferencesPanel() {
  const facets = useRefFacets();
  const [importing, setImporting] = useState(false);
  const [exam, setExam] = useState('');
  const [year, setYear] = useState<number | undefined>();
  const [subject, setSubject] = useState('');
  const [status, setStatus] = useState<(typeof STATUSES)[number]>('all');
  const [search, setSearch] = useState('');
  const filters: RefFilters = {
    status,
    ...(exam && { exam }),
    ...(year !== undefined && { year }),
    ...(subject && { subject }),
    ...(search.trim().length >= 3 && { search: search.trim() }),
  };
  const list = useRefList(filters);
  const questions = list.data?.pages.flatMap((p) => p.questions) ?? [];

  if (importing) return <RefImport onDone={() => setImporting(false)} />;

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label={t('refs.exam')}
          className={`${SELECT} w-auto`}
          value={exam}
          onChange={(e) => setExam(e.target.value)}
        >
          <option value="">{t('refs.allExams')}</option>
          {facets.data?.exams.map((x) => (
            <option key={x.name} value={x.name}>
              {x.name} ({x.count})
            </option>
          ))}
        </select>
        <select
          aria-label={t('refs.year')}
          className={`${SELECT} w-auto`}
          value={year ?? ''}
          onChange={(e) => setYear(e.target.value ? Number(e.target.value) : undefined)}
        >
          <option value="">{t('pyq.allYears')}</option>
          {facets.data?.years.map((y) => (
            <option key={y.year} value={y.year}>
              {y.year} ({y.count})
            </option>
          ))}
        </select>
        <select
          aria-label={t('refs.subject')}
          className={`${SELECT} w-auto`}
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
        >
          <option value="">{t('pyq.allSubjects')}</option>
          {facets.data?.subjects.map((s) => (
            <option key={s.name} value={s.name}>
              {s.name} ({s.count})
            </option>
          ))}
        </select>
        <select
          aria-label={t('refs.status')}
          className={`${SELECT} w-auto`}
          value={status}
          onChange={(e) => setStatus(e.target.value as typeof status)}
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(`refs.status.${s}`)}
            </option>
          ))}
        </select>
        <input
          type="search"
          aria-label={t('pyq.search')}
          placeholder={t('pyq.search')}
          className={`${SELECT} w-48`}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {list.data && (
          <span className="text-kiwi-muted text-sm">
            {t('pyq.count', { count: list.data.pages[0]?.total ?? 0 })}
          </span>
        )}
        <button
          type="button"
          className={`${DARK_BUTTON} ml-auto`}
          onClick={() => setImporting(true)}
        >
          {t('refs.importPaper')}
        </button>
      </div>
      {list.isPending && <CenteredMessage>{t('common.loading')}</CenteredMessage>}
      {list.isError && <p className="text-rose-600 text-sm">{t('admin.loadFailed')}</p>}
      {list.data && questions.length === 0 && (
        <p className="py-10 text-center text-kiwi-muted text-sm">{t('refs.none')}</p>
      )}
      {questions.map((q) => (
        <RefCard key={q.id} question={q} />
      ))}
      {list.hasNextPage && (
        <QuietButton
          className="justify-self-center"
          disabled={list.isFetchingNextPage}
          onClick={() => list.fetchNextPage()}
        >
          {t('content.more')}
        </QuietButton>
      )}
    </div>
  );
}
