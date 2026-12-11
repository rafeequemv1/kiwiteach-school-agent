import { t } from '../../../i18n';
import { skillIcon } from './skill-icon';
import { useAgent } from './use-approvals';

/** Under an answer that read the calendar: opens the school's calendar in the panel. */
export function CalendarCard() {
  const agent = useAgent();
  if (!agent) return null;
  return (
    <button
      type="button"
      onClick={() => agent.openCalendar()}
      className="mt-1 flex w-full max-w-sm items-center gap-3 rounded-xl border border-kiwi-border bg-kiwi-surface p-2.5 text-left transition hover:border-kiwi-border-strong hover:bg-kiwi-hover"
    >
      <img src={skillIcon('calendar')} alt="" className="size-9 shrink-0 rounded-[9px]" />
      <span className="grid min-w-0 flex-1">
        <span className="truncate font-semibold text-[13px] text-kiwi-text">
          {t('skills.calendar')}
        </span>
        <span className="text-[11px] text-kiwi-muted">
          {t('skills.calendarCard')}
          {' · '}
          {agent.wide ? t('agent.openInPane') : t('skills.classTests')}
        </span>
      </span>
    </button>
  );
}
