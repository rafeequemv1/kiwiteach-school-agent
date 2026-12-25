import type { MadeResult } from '@kiwiteach/shared';
import { t } from '../../../i18n';
import { TESTS_PATH } from '../../class-tests/paths';
import { EXAMS_PATH } from '../../online-tests/paths';
import { usePath } from '../../shell/route';
import { STUDENTS_PATH } from '../../students/paths';
import { madeMore, OPENS_TEST } from './change-more';
import { dayLabel, when } from './change-text';
import { skillIcon } from './skill-icon';
import { useAgent } from './use-approvals';

type Change = Extract<MadeResult, { kind: 'change' }>;

const DARK =
  'rounded-lg bg-zinc-900 px-3 py-1.5 font-semibold text-white text-xs hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900';

/** The line under the name: what changed. */
function changeLine(r: Change): string {
  const more = madeMore(r);
  if (more) return more;
  switch (r.tool) {
    case 'edit_class_test':
      return t('agent.made.edit_class_test', { count: r.count ?? 0 });
    case 'reschedule_online_exam':
      return t('agent.made.reschedule_online_exam', { time: r.at ? when(r.at) : '' });
    case 'set_exam_results':
      return r.day === 'on_submit'
        ? t('agent.made.set_exam_results.on_submit')
        : t('agent.made.set_exam_results.after_close');
    case 'create_class':
      return t('agent.made.create_class', { code: r.day ?? '' });
    case 'add_students':
      return t('agent.made.add_students', { count: r.count ?? 0 });
    case 'unschedule_class_test':
      return r.day
        ? `${t('agent.made.unschedule_class_test')} · ${dayLabel(r.day)}`
        : t('agent.made.unschedule_class_test');
    case 'delete_class_test':
      return t('agent.made.delete_class_test');
    case 'cancel_online_exam':
      return t('agent.made.cancel_online_exam');
    default:
      return t('agent.made.report_question');
  }
}

/** Where the result's button goes: the test, the calendar, exams, the class, or nowhere. */
function useOpen(r: Change): { label: string; go: () => void; test?: boolean } | null {
  const agent = useAgent();
  const [, navigate] = usePath();
  const school = agent?.schoolId ?? '';
  if (OPENS_TEST.has(r.tool) && r.id) {
    const id = r.id;
    return { label: t('agent.openTest'), go: () => agent?.openTest(id), test: true };
  }
  switch (r.tool) {
    case 'edit_class_test': {
      const id = r.id;
      if (!id) return null;
      return { label: t('agent.openTest'), go: () => agent?.openTest(id), test: true };
    }
    case 'delete_class_test':
    case 'create_test_folder':
    case 'move_tests_to_folder':
      return { label: t('agent.open.tests'), go: () => navigate(`${TESTS_PATH}/${school}`) };
    case 'unschedule_class_test':
      return { label: t('skills.showCalendar'), go: () => agent?.openCalendar() };
    case 'reschedule_online_exam':
    case 'cancel_online_exam':
    case 'set_exam_results':
      return { label: t('agent.openExams'), go: () => navigate(EXAMS_PATH) };
    case 'create_class':
    case 'add_students':
      return {
        label: t('agent.open.class'),
        go: () => navigate(`${STUDENTS_PATH}/${school}${r.id ? `/${r.id}` : ''}`),
      };
    default:
      return null;
  }
}

const ICON: Partial<Record<Change['tool'], string>> = {
  unschedule_class_test: 'calendar',
  reschedule_online_exam: 'calendar',
  create_class: 'lessonplan',
  add_students: 'lessonplan',
  report_question: 'mcq',
  remember_note: 'lessonplan',
};

/** A paper's name; beside the panel, a press brings that paper back into it. */
export function PaperName({ name, onOpen }: { name: string; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="truncate text-left font-semibold text-[13px] text-kiwi-text hover:underline"
    >
      {name}
    </button>
  );
}

/** What an approved change did, with a button to the page that shows it. */
export function ChangeCard({ result }: { result: Change }) {
  const open = useOpen(result);
  const wide = useAgent()?.wide;
  return (
    <div className="flex w-full max-w-md flex-wrap items-center gap-3 rounded-xl border border-kiwi-border bg-kiwi-surface p-2.5">
      <img
        src={skillIcon(ICON[result.tool] ?? 'paper')}
        alt=""
        className="size-9 shrink-0 rounded-[9px]"
      />
      <span className="grid min-w-0 flex-1">
        {open?.test && wide ? (
          <PaperName name={result.name} onOpen={open.go} />
        ) : (
          <span className="truncate font-semibold text-[13px] text-kiwi-text">{result.name}</span>
        )}
        <span className="text-[11px] text-kiwi-muted">{changeLine(result)}</span>
      </span>
      {open && !(open.test && wide) && (
        <button type="button" onClick={open.go} className={DARK}>
          {open.label}
        </button>
      )}
    </div>
  );
}
