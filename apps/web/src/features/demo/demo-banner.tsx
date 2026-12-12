import { type ResponseOf, routes } from '@kiwiteach/shared';
import { GraduationCap } from 'lucide-react';
import { useState } from 'react';
import { t } from '../../i18n';
import { api } from '../../lib/api';

type Me = ResponseOf<typeof routes.me>;

/**
 * Shown on every page of a demo (decision 0018), in the old demo mode's
 * colours. "Create your account" leaves the demo and opens sign-up.
 */
export function DemoBanner({ me }: { me: Me }) {
  const [leaving, setLeaving] = useState(false);
  const ends = me.user.demoExpiresAt;
  if (!ends) return null;
  const when = new Date(ends * 1000).toLocaleString(undefined, {
    weekday: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });

  async function signUp() {
    setLeaving(true);
    await api(routes.signOut).catch(() => undefined);
    window.location.assign('/signup');
  }

  return (
    <div className="shrink-0 border-violet-200 border-b bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2 text-white">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <GraduationCap aria-hidden="true" className="size-5 shrink-0 opacity-90" />
          <div className="min-w-0">
            <p className="font-semibold text-[11px] text-violet-200 uppercase tracking-wider">
              {t('demo.label')}
            </p>
            <p className="text-violet-100 text-xs">{t('demo.body', { when })}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void signUp()}
          disabled={leaving}
          className="inline-flex items-center rounded-full border border-white/30 bg-white/10 px-3 py-1.5 font-semibold text-xs hover:bg-white/20 disabled:opacity-60"
        >
          {t('demo.signUp')}
        </button>
      </div>
    </div>
  );
}
