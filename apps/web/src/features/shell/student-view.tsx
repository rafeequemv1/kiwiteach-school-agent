import type { ResponseOf, routes } from '@kiwiteach/shared';
import { Eye } from 'lucide-react';
import { useState } from 'react';
import { t } from '../../i18n';

type Me = ResponseOf<typeof routes.me>;

/** Holds the address to go back to. Kept for the tab, as a test opens on its own page. */
const KEY = 'kiwi:student-view';

function saved(): string | null {
  try {
    return window.sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

/**
 * An operator looking at the app as a student. Only what is shown changes: the
 * server still knows them as themselves, so results they see are their own.
 */
export function useStudentView(me: Me, navigate: (to: string) => void) {
  const operator = me.platformRoles.includes('operator');
  const [back, setBack] = useState(saved);
  const on = operator && back !== null;
  function keep(value: string | null) {
    setBack(value);
    try {
      if (value === null) window.sessionStorage.removeItem(KEY);
      else window.sessionStorage.setItem(KEY, value);
    } catch {
      // Storage is blocked: the view lasts until the page reloads.
    }
  }
  return {
    on,
    me: on ? asStudent(me) : me,
    enter: operator
      ? () => {
          keep(window.location.pathname);
          navigate('/app/home');
        }
      : null,
    leave: () => {
      const to = back ?? '/app';
      keep(null);
      navigate(to);
    },
  };
}

/** The same person as a student with no school or platform role. */
export function asStudent(me: Me): Me {
  return {
    ...me,
    user: { ...me.user, accountType: 'student' },
    schools: [],
    platformRoles: [],
  };
}

export function StudentViewBar({ onLeave }: { onLeave: () => void }) {
  return (
    <div
      role="status"
      className="flex shrink-0 items-center justify-center gap-3 bg-zinc-900 px-3 py-1.5 text-white text-xs"
    >
      <span className="flex items-center gap-1.5">
        <Eye aria-hidden="true" className="size-3.5" />
        {t('shell.studentViewOn')}
      </span>
      <button
        type="button"
        onClick={onLeave}
        className="rounded-md bg-white/15 px-2 py-1 font-semibold hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-white"
      >
        {t('shell.studentViewLeave')}
      </button>
    </div>
  );
}
