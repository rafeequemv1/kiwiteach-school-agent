import { type ApprovalCard, FLAG_REASON_TEXT, type FlagReason } from '@kiwiteach/shared';
import { t } from '../../../i18n';
import { describeMore } from './change-more';

/** "Fri 18 Dec 2026" for a YYYY-MM-DD day. */
export const dayLabel = (day: string) => {
  const [y, m, d] = day.split('-').map(Number);
  if (!y || !m || !d) return day;
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

export const when = (seconds: number) =>
  new Date(seconds * 1000).toLocaleString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });

const numbers = (list: readonly number[] | null | undefined) => (list ?? []).join(', ');
const reasonText = (reason: string | null | undefined) =>
  FLAG_REASON_TEXT[reason as FlagReason] ?? reason ?? '';

/** The card line for the tools added after the first four (edit, cancel, roster, reports). */
export function describeChange(card: ApprovalCard): string | null {
  const more = describeMore(card);
  if (more) return more;
  const ch = card.change ?? {};
  const name = card.name;
  switch (card.tool) {
    case 'edit_class_test': {
      const parts: string[] = [];
      if (ch.rename) parts.push(t('agent.edit.rename', { name: ch.rename }));
      if (ch.remove?.length) parts.push(t('agent.edit.remove', { numbers: numbers(ch.remove) }));
      if (ch.replace?.length) {
        parts.push(t('agent.edit.replace', { numbers: numbers(ch.replace) }));
      }
      if (card.chapters.length) {
        const chapters = card.chapters.map((c) => `${c.name} (${c.count})`).join(', ');
        parts.push(t('agent.edit.add', { chapters }));
      }
      if (card.mix) parts.push(t('agent.edit.mix', card.mix));
      return t('agent.edit.title', { name, changes: parts.join('; ') });
    }
    case 'delete_class_test':
      return ch.fromDay
        ? t('agent.delete.scheduled', { name, day: dayLabel(ch.fromDay) })
        : t('agent.delete.test', { name });
    case 'unschedule_class_test':
      return t('agent.unschedule', { name, day: dayLabel(ch.fromDay ?? '') });
    case 'reschedule_online_exam':
      return t('agent.rescheduleExam', {
        name,
        opens: card.opensAt ? when(card.opensAt) : '',
        closes: card.closesAt ? when(card.closesAt) : '',
      });
    case 'cancel_online_exam':
      return ch.started
        ? `${t('agent.cancelExam', { name })} ${t('agent.cancelExamStarted', { count: ch.started })}`
        : t('agent.cancelExam', { name });
    case 'set_exam_results':
      return ch.results === 'on_submit'
        ? t('agent.results.release', { name })
        : t('agent.results.hold', { name });
    case 'create_class':
      return t('agent.createClass', { name });
    case 'add_students': {
      const parts: string[] = [];
      if (ch.added?.length) parts.push(t('agent.addStudents.new', { names: ch.added.join(', ') }));
      if (ch.moved?.length) parts.push(t('agent.addStudents.move', { names: ch.moved.join(', ') }));
      return t('agent.addStudents', { name, changes: parts.join('; ') });
    }
    case 'report_question':
      return t('agent.reportQuestion', {
        question: ch.question ?? name,
        reason: reasonText(ch.reason),
      });
    case 'schedule_class_test':
      return ch.fromDay
        ? t('agent.reschedule', {
            name,
            from: dayLabel(ch.fromDay),
            day: dayLabel(card.scheduledOn ?? ''),
          })
        : null;
    default:
      return null;
  }
}
