import type { ExamSyllabusTopic, SyllabusSubject } from '@kiwiteach/shared';
import { t } from '../../../i18n';
import { Chip, LABEL, PANEL } from '../admin-kit';
import { ChartCard, VISUAL_FILL } from '../question-db/bars';

const PYQ = VISUAL_FILL.figure;
const OTHER = VISUAL_FILL.text;

/** The units of a syllabus, each opening to its topics and their question counts. */
export function UnitList({ subjects }: { subjects: SyllabusSubject[] }) {
  const topics = subjects.flatMap((s) => s.units).flatMap((u) => u.topics);
  const max = Math.max(1, ...topics.map((x) => x.questions));
  return (
    <ChartCard title={t('examSyllabus.units')} note={t('examSyllabus.overlap')}>
      <ul className="flex flex-wrap gap-4 text-kiwi-text text-xs">
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className={`size-2.5 rounded-sm ${PYQ}`} />
          {t('examSyllabus.pyq')}
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className={`size-2.5 rounded-sm ${OTHER}`} />
          {t('examSyllabus.other')}
        </li>
      </ul>
      {subjects.map((s) => (
        <section key={s.name} className="grid min-w-0 gap-2">
          <h3 className={LABEL}>{s.name}</h3>
          {s.units.map((u) => (
            <Unit key={u.name} name={u.name} topics={u.topics} max={max} />
          ))}
        </section>
      ))}
    </ChartCard>
  );
}

function Unit({ name, topics, max }: { name: string; topics: ExamSyllabusTopic[]; max: number }) {
  const empty = topics.filter((x) => x.questions === 0).length;
  return (
    <details className={PANEL}>
      <summary className="cursor-pointer px-3 py-2.5 text-kiwi-text text-sm hover:bg-kiwi-hover">
        <span className="font-medium">{name}</span>{' '}
        <span className="text-kiwi-muted text-xs tabular-nums">
          {t('examSyllabus.unitCounts', {
            topics: topics.length,
            questions: topics.reduce((n, x) => n + x.questions, 0).toLocaleString('en-IN'),
          })}
        </span>{' '}
        {empty > 0 && <Chip tone="amber">{t('examSyllabus.unitEmpty', { count: empty })}</Chip>}
      </summary>
      <ul className="border-kiwi-border border-t">
        {topics.map((x) => (
          <TopicRow key={x.id} topic={x} max={max} />
        ))}
      </ul>
    </details>
  );
}

function TopicRow({ topic, max }: { topic: ExamSyllabusTopic; max: number }) {
  const none = topic.questions === 0;
  const parts = [
    [PYQ, topic.pyq],
    [OTHER, topic.questions - topic.pyq],
  ] as const;
  return (
    <li
      className={`grid items-center gap-x-4 gap-y-1.5 px-3 py-2 text-xs md:grid-cols-[minmax(0,1fr)_minmax(0,14rem)_6.5rem] ${none ? 'bg-amber-50 dark:bg-amber-400/10' : ''}`}
    >
      <span className="grid min-w-0 gap-0.5">
        <span className="break-words text-kiwi-text" title={topic.detail ?? undefined}>
          {topic.title} {topic.origin === 'ncert' && <Chip>{t('examSyllabus.ncert')}</Chip>}
        </span>
        <span className="break-words text-[11px] text-kiwi-muted">
          {topic.chapterName ?? t('examSyllabus.noChapter')}
        </span>
      </span>
      <span className="flex h-2 gap-0.5" aria-hidden="true">
        {parts.map(([fill, n]) =>
          n > 0 ? (
            <span
              key={fill}
              className={`h-full last:rounded-r ${fill}`}
              style={{ width: `${(n / max) * 100}%` }}
            />
          ) : null,
        )}
      </span>
      <span className="tabular-nums md:text-right">
        {none ? (
          <Chip tone="amber">{t('examSyllabus.noQuestions')}</Chip>
        ) : (
          <span className="text-kiwi-muted">
            <strong className="font-semibold text-kiwi-text">
              {topic.questions.toLocaleString('en-IN')}
            </strong>{' '}
            {t('examSyllabus.ofPyq', { count: topic.pyq })}
          </span>
        )}
      </span>
    </li>
  );
}
