import type { PyqQuestion } from '@kiwiteach/shared';
import { useState } from 'react';
import { t } from '../../../i18n';
import { CenteredMessage, QuietButton } from '../../../ui';
import { DARK_BUTTON, LIGHT_BUTTON } from '../../../workspace';
import { SELECT } from '../chapter-picker';
import { MathText } from '../math';
import { PyqForm } from './pyq-form';
import { type PyqFilters, usePaperDrafts, usePyqFacets, usePyqList } from './use-content';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

/** Papers kept private until they may be shown, each opening in the test screen. */
function DraftPapers() {
  const papers = usePaperDrafts().data?.papers ?? [];
  if (papers.length === 0) return null;
  const exams = [...new Set(papers.map((p) => p.exam))];
  return (
    <section className="grid gap-2 rounded-md border border-kiwi-border bg-kiwi-surface p-3 text-sm">
      <h3 className="font-medium">{t('pyq.drafts')}</h3>
      <p className="text-kiwi-muted text-xs">{t('pyq.draftsHint')}</p>
      {exams.map((exam) => {
        const own = papers.filter((p) => p.exam === exam);
        return (
          <div key={exam} className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-kiwi-muted">{own[0]?.examName}</span>
            {own.map((p) => (
              <a
                key={p.year}
                href={`/attend#exam=${exam}&year=${p.year}&draft=1&from=admin`}
                className={LIGHT_BUTTON}
              >
                {t('pyq.draftLink', { year: p.year, count: p.questions })}
              </a>
            ))}
          </div>
        );
      })}
    </section>
  );
}

/** Past-year questions by year and subject: browse, correct, add (the old PYQ manager). */
export function PyqPanel() {
  const facets = usePyqFacets();
  const [year, setYear] = useState<number | undefined>();
  const [subject, setSubject] = useState('');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<PyqQuestion | 'new' | null>(null);
  const filters: PyqFilters = {
    ...(year !== undefined && { year }),
    ...(subject && { subject }),
    ...(search.trim().length >= 3 && { search: search.trim() }),
  };
  const list = usePyqList(filters);
  const questions = list.data?.pages.flatMap((p) => p.questions) ?? [];

  return (
    <div className="grid gap-4">
      <DraftPapers />
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label={t('pyq.year')}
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
          aria-label={t('pyq.subject')}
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
          onClick={() => setEditing('new')}
        >
          {t('pyq.add')}
        </button>
      </div>
      {editing === 'new' && (
        <PyqForm question={null} defaults={{ year, subject }} onClose={() => setEditing(null)} />
      )}
      {list.isPending && <CenteredMessage>{t('common.loading')}</CenteredMessage>}
      {list.isError && <p className="text-rose-600 text-sm">{t('admin.loadFailed')}</p>}
      {questions.map((q) =>
        editing !== 'new' && editing?.id === q.id ? (
          <PyqForm key={q.id} question={q} defaults={{}} onClose={() => setEditing(null)} />
        ) : (
          <article
            key={q.id}
            className="grid gap-2 rounded-md border border-kiwi-border bg-kiwi-surface p-3 text-sm"
          >
            <div className="flex flex-wrap items-center gap-2 text-kiwi-muted text-xs">
              <span>
                {[q.year, q.sourceExam, q.subjectName, q.chapterName].filter(Boolean).join(' · ')}
              </span>
              <button
                type="button"
                className={`${LIGHT_BUTTON} ml-auto`}
                onClick={() => setEditing(q)}
              >
                {t('pyq.edit')}
              </button>
            </div>
            <MathText text={q.questionText} />
            <ol className="grid gap-1 sm:grid-cols-2">
              {q.options.map((o, i) => (
                <li
                  key={LETTERS[i]}
                  className={
                    i === q.correctIndex ? 'font-medium text-emerald-700 dark:text-emerald-300' : ''
                  }
                >
                  ({LETTERS[i]}) <MathText text={o} className="inline" />
                </li>
              ))}
            </ol>
          </article>
        ),
      )}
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
