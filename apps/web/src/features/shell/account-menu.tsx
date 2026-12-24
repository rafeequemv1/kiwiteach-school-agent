import type { ResponseOf, routes } from '@kiwiteach/shared';
import {
  ChevronsUpDown,
  Globe,
  GraduationCap,
  Library,
  LogOut,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { t } from '../../i18n';
import { signOutAndLeave } from '../auth/use-me';
import { useTheme } from './theme';

type Me = ResponseOf<typeof routes.me>;

const ITEM =
  'flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] text-kiwi-text-2 hover:bg-kiwi-hover focus-visible:bg-kiwi-hover focus-visible:outline-none';

export function initialsFor(me: Me['user']): string {
  const name = me.displayName?.trim() || me.email.split('@')[0] || '?';
  const parts = name.split(/[\s._-]+/).filter(Boolean);
  const letters = parts.length > 1 ? `${parts[0]?.[0]}${parts[1]?.[0]}` : name.slice(0, 2);
  return letters.toUpperCase();
}

/** The old sidebar's account button: initials, name, and a menu that opens upwards. */
export function AccountMenu({
  me,
  collapsed,
  onAdmin,
  onQuestionBank,
  onStudentView,
}: {
  me: Me;
  collapsed: boolean;
  onAdmin: (() => void) | null;
  /** Teachers: the old menu's "Reviewer view", now the question bank. */
  onQuestionBank: (() => void) | null;
  /** Operators: see the app as a student does. */
  onStudentView: (() => void) | null;
}) {
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [theme, toggleTheme] = useTheme();
  const box = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const name = me.user.displayName?.trim() || me.user.email;

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  async function logOut() {
    setLeaving(true);
    await signOutAndLeave();
  }

  return (
    <div ref={box} className="relative min-w-0">
      {open && (
        <div
          id={menuId}
          role="menu"
          className="absolute right-0 bottom-[calc(100%+0.4rem)] left-0 z-50 min-w-56 overflow-hidden rounded-[10px] border border-kiwi-border bg-kiwi-elevated shadow-lg"
        >
          <div className="border-kiwi-border border-b px-3 py-2.5">
            <p className="truncate font-medium text-[13px]">{name}</p>
            {me.user.displayName && (
              <p className="mt-0.5 truncate text-[11px] text-kiwi-muted">{me.user.email}</p>
            )}
          </div>
          <div className="p-1.5">
            <button type="button" role="menuitem" className={ITEM} onClick={toggleTheme}>
              {theme === 'dark' ? (
                <Sun aria-hidden="true" className="size-4" />
              ) : (
                <Moon aria-hidden="true" className="size-4" />
              )}
              <span>{t(theme === 'dark' ? 'shell.lightTheme' : 'shell.darkTheme')}</span>
            </button>
            {onQuestionBank && (
              <button
                type="button"
                role="menuitem"
                className={ITEM}
                onClick={() => {
                  setOpen(false);
                  onQuestionBank();
                }}
              >
                <Library aria-hidden="true" className="size-4" />
                <span>{t('section.review')}</span>
              </button>
            )}
            {onAdmin && (
              <button
                type="button"
                role="menuitem"
                className={ITEM}
                onClick={() => {
                  setOpen(false);
                  onAdmin();
                }}
              >
                <ShieldCheck aria-hidden="true" className="size-4" />
                <span>{t('section.admin')}</span>
              </button>
            )}
            {onStudentView && (
              <button
                type="button"
                role="menuitem"
                className={ITEM}
                onClick={() => {
                  setOpen(false);
                  onStudentView();
                }}
              >
                <GraduationCap aria-hidden="true" className="size-4" />
                <span>{t('shell.studentView')}</span>
              </button>
            )}
            <a role="menuitem" className={ITEM} href="/">
              <Globe aria-hidden="true" className="size-4" />
              <span>{t('shell.website')}</span>
            </a>
          </div>
          <div className="border-kiwi-border border-t p-1.5">
            <button
              type="button"
              role="menuitem"
              className={ITEM}
              disabled={leaving}
              onClick={logOut}
            >
              <LogOut aria-hidden="true" className="size-4" />
              <span>{t(leaving ? 'shell.loggingOut' : 'shell.logOut')}</span>
            </button>
          </div>
        </div>
      )}
      <button
        type="button"
        title={t('shell.accountMenu')}
        aria-label={collapsed ? t('shell.accountMenu') : undefined}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((v) => !v)}
        className={`flex w-full items-center rounded-lg p-1.5 hover:bg-kiwi-hover active:scale-[0.96] ${
          collapsed ? 'justify-center' : 'gap-2.5'
        }`}
      >
        <span className="flex size-8 shrink-0 items-center justify-center rounded-[8px] bg-brand-500 font-semibold text-[11px] text-white">
          {initialsFor(me.user)}
        </span>
        {!collapsed && (
          <>
            <span className="min-w-0 flex-1 truncate text-left">
              <span className="block truncate font-medium text-[13px] leading-tight">{name}</span>
              <span className="block truncate text-[11px] text-kiwi-muted leading-tight">
                {t('shell.account')}
              </span>
            </span>
            <ChevronsUpDown aria-hidden="true" className="size-3 shrink-0 text-kiwi-muted" />
          </>
        )}
      </button>
    </div>
  );
}
