import { useState } from 'react';
import { t } from '../../i18n';
import { StartLink, timeText } from './bits';
import { SourceCredit } from './source-credit';
import { attendHref, doneCount, percentOf, statusOf, subjectName } from './study-model';
import { CARD, type StudyData, StudyPage } from './study-page';

/** A test for each chapter, by subject and class. */
export function ChapterTests() {
  return (
    <StudyPage title={t('section.chapterTests')} intro={t('study.chapters.intro')}>
      {(data) => <Chapters key={data.exam} data={data} />}
    </StudyPage>
  );
}

function Chapters({ data: { exam, catalog, status } }: { data: StudyData }) {
  const subjects = [...new Set(catalog.chapterTests.map((c) => c.subject))].sort();
  const [picked, setPicked] = useState(subjects[0] ?? '');
  const [search, setSearch] = useState('');
  const q = search.trim().toLowerCase();
  // A search looks through every subject.
  const shown = catalog.chapterTests
    .filter((c) => (q ? c.name.toLowerCase().includes(q) : c.subject === picked))
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <fieldset className="flex min-w-0 flex-wrap gap-2">
          <legend className="sr-only">{t('study.subject')}</legend>
          {subjects.map((s) => {
            const slugs = catalog.chapterTests.filter((c) => c.subject === s).map((c) => c.slug);
            const on = !q && s === picked;
            return (
              <button
                key={s}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  setPicked(s);
                  setSearch('');
                }}
                className={`flex items-center gap-2 rounded-lg border px-3 py-2 font-semibold text-sm focus-visible:outline-2 focus-visible:outline-brand-600 ${
                  on
                    ? 'border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-zinc-900'
                    : 'border-kiwi-border bg-kiwi-surface hover:bg-kiwi-hover'
                }`}
              >
                {subjectName(s)}
                <span className="font-normal text-xs tabular-nums opacity-75">
                  {doneCount(status, 'test', slugs)}/{slugs.length}
                </span>
              </button>
            );
          })}
        </fieldset>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('study.chapters.search')}
          aria-label={t('study.chapters.search')}
          className="min-w-0 flex-1 basis-52 rounded-lg border border-kiwi-border-strong bg-kiwi-surface px-3 py-2 text-sm focus-visible:border-brand-500 focus-visible:outline-2 focus-visible:outline-brand-500"
        />
      </div>
      {shown.length === 0 && (
        <p className="text-kiwi-muted text-sm">{t('study.chapters.none', { q: search.trim() })}</p>
      )}
      {([11, 12] as const).map((level) => {
        const rows = shown.filter((c) => c.classLevel === level);
        if (rows.length === 0) return null;
        return (
          <section key={level} className="grid gap-2">
            <h2 className="font-semibold text-sm">{t('study.class', { level })}</h2>
            <ul className={`${CARD} divide-y divide-kiwi-border`}>
              {rows.map((c) => {
                const mine = statusOf(status, 'test', c.slug);
                return (
                  <li key={c.slug} className="flex items-center gap-3 px-4 py-2.5">
                    <span className="grid min-w-0 flex-1 gap-0.5">
                      <span className="font-medium text-sm">{c.name}</span>
                      <span className="text-kiwi-muted text-xs">
                        {q && `${subjectName(c.subject)} · `}
                        {t('study.metaShort', {
                          questions: c.questionCount,
                          time: timeText(c.minutes),
                        })}
                        {mine.last && (
                          <span className="font-medium text-kiwi-text-2">
                            {' · '}
                            {t('study.lastWas', { percent: percentOf(mine.last) })}
                          </span>
                        )}
                      </span>
                    </span>
                    <StartLink
                      href={attendHref(exam, { test: c.slug }, 'chapter-tests')}
                      title={c.name}
                      status={mine}
                    />
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      {exam === 'neet' && <SourceCredit exam="neet" />}
    </div>
  );
}
