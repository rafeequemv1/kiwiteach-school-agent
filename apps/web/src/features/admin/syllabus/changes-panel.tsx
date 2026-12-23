import type { ChangedTopic, ExamSyllabusDetail } from '@kiwiteach/shared';
import { t } from '../../../i18n';
import { ChartCard } from '../question-db/bars';

/** What this year added and dropped against the year stored before it. */
export function ChangesPanel({
  changes,
  subject,
}: {
  changes: ExamSyllabusDetail['changes'];
  /** '' for every subject. */
  subject: string;
}) {
  if (!changes) {
    return <p className="text-kiwi-muted text-xs">{t('examSyllabus.noEarlier')}</p>;
  }
  const inSubject = (list: ChangedTopic[]) => list.filter((x) => !subject || x.subject === subject);
  const added = inSubject(changes.added);
  const dropped = inSubject(changes.dropped);
  return (
    <ChartCard title={t('examSyllabus.changes', { year: changes.sinceYear })}>
      <div className="grid gap-4 md:grid-cols-2">
        <TopicList title={t('examSyllabus.added', { count: added.length })} topics={added} />
        <TopicList title={t('examSyllabus.dropped', { count: dropped.length })} topics={dropped} />
      </div>
    </ChartCard>
  );
}

function TopicList({ title, topics }: { title: string; topics: ChangedTopic[] }) {
  return (
    <section className="grid min-w-0 content-start gap-2 text-xs">
      <h3 className="font-semibold text-kiwi-text">{title}</h3>
      {topics.length === 0 && <p className="text-kiwi-muted">{t('examSyllabus.nothing')}</p>}
      <ul className="grid max-h-72 gap-2 overflow-y-auto">
        {topics.map((x) => (
          <li key={x.id} className="grid gap-0.5">
            <span className="break-words text-kiwi-text">{x.title}</span>
            <span className="break-words text-[11px] text-kiwi-muted">
              <span className="capitalize">{x.subject}</span> · {x.unit} ·{' '}
              {t('examSyllabus.questionCount', { count: x.questions.toLocaleString('en-IN') })}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
