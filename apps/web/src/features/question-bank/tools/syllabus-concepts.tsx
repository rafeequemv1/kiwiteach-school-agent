import { routes, type SyllabusChapter } from '@kiwiteach/shared';
import { useQuery } from '@tanstack/react-query';
import { t } from '../../../i18n';
import { api } from '../../../lib/api';
import { failureText } from '../../review/errors';

const WEIGHT = [
  'syllabus.weight.1',
  'syllabus.weight.1',
  'syllabus.weight.2',
  'syllabus.weight.3',
] as const;

/**
 * A chapter's concept map: every testable concept of the NCERT chapter by
 * section, how often the exam asks it, and how many bank questions test it,
 * so gaps show at a glance. Read-only; the maps are written with the bank.
 */
export function ChapterConcepts({ chapter }: { chapter: SyllabusChapter }) {
  const query = useQuery({
    queryKey: ['content-concepts', chapter.id],
    queryFn: ({ signal }) =>
      api(routes.chapterConcepts, { params: { chapterId: chapter.id }, signal }),
  });
  if (query.isPending) return <p className="ml-8 text-kiwi-muted text-sm">{t('common.loading')}</p>;
  if (query.isError) {
    return (
      <p role="alert" className="ml-8 text-rose-600 text-sm">
        {failureText(query.error)}
      </p>
    );
  }
  const { concepts, untagged } = query.data;
  if (!concepts.length) {
    return <p className="ml-8 text-kiwi-muted text-sm">{t('syllabus.noConcepts')}</p>;
  }
  const live = concepts.filter((k) => !k.skipped);
  const covered = live.filter((k) => k.questions.total > 0).length;
  const sections = new Map<string, typeof concepts>();
  for (const k of live) {
    const key = k.section ?? '—';
    sections.set(key, [...(sections.get(key) ?? []), k]);
  }
  const skipped = concepts.filter((k) => k.skipped);
  return (
    <div className="ml-8 grid gap-3 rounded-md bg-kiwi-surface-muted p-3">
      <p className="text-kiwi-muted text-xs">
        {t('syllabus.conceptSummary', { covered, total: live.length, untagged })}
      </p>
      {[...sections].map(([section, list]) => (
        <section key={section} className="grid gap-1">
          <h4 className="font-medium text-xs">{section}</h4>
          <ul className="grid gap-1">
            {list.map((k) => (
              <li
                key={k.code}
                className="grid grid-cols-[3rem_1fr_auto] items-baseline gap-2 text-sm"
              >
                <span className="text-kiwi-muted text-xs tabular-nums">{k.code}</span>
                <span>
                  {k.concept}
                  {k.kind && <span className="ml-2 text-kiwi-muted text-xs">{k.kind}</span>}
                </span>
                <span className="flex items-center gap-2 text-xs">
                  <span
                    className="rounded-full border border-kiwi-border px-2 py-0.5"
                    title={t('syllabus.weightTitle')}
                  >
                    {t(WEIGHT[k.weight] ?? WEIGHT[1])}
                  </span>
                  <span
                    className={
                      k.questions.total === 0
                        ? 'font-medium text-rose-600 tabular-nums'
                        : 'tabular-nums'
                    }
                    title={t('syllabus.conceptQuestionsTitle', {
                      verified: k.questions.verified,
                      review: k.questions.review,
                    })}
                  >
                    {t('syllabus.conceptQuestions', { count: k.questions.total })}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {skipped.length > 0 && (
        <details className="text-kiwi-muted text-xs">
          <summary>{t('syllabus.skippedConcepts', { count: skipped.length })}</summary>
          <ul className="mt-1 grid gap-1">
            {skipped.map((k) => (
              <li key={k.code}>
                {k.concept}
                {k.note ? ` — ${k.note}` : ''}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
