import type { StudyExam } from '@kiwiteach/shared';
import { paperSources } from '@kiwiteach/shared/paper-source';
import { t } from '../../i18n';

/** Small print: who set the exam's past papers, linked to their official websites. */
export function SourceCredit({ exam }: { exam: StudyExam }) {
  return (
    <p className="text-kiwi-muted text-xs">
      {t('study.source')}{' '}
      {paperSources(exam, null).map((s, i) => (
        <span key={s.short}>
          {i > 0 && ', '}
          <a href={s.url} title={s.papers} target="_blank" rel="noreferrer" className="underline">
            {s.short}
          </a>
        </span>
      ))}
    </p>
  );
}
