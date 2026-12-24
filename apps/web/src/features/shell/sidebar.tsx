import { DEFAULT_PLATFORM_BRANDING, type ResponseOf, type routes } from '@kiwiteach/shared';
import { ChevronLeft, Plus, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { t } from '../../i18n';
import { logoUrl } from '../settings/use-settings-extras';
import { AccountMenu } from './account-menu';
import { SectionIcon } from './icons';
import { permissionsIn, SECTIONS, type SectionId, workspaceNav } from './sections';

type Me = ResponseOf<typeof routes.me>;

const LINK =
  'flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] transition-[background-color,color,transform] duration-150 hover:bg-kiwi-hover active:scale-[0.98]';

interface SidebarProps {
  me: Me;
  active: SectionId;
  collapsed: boolean;
  /** The open panel's width in pixels, set by dragging its edge. */
  width?: number;
  /** Being dragged now: follow the pointer without the width animation. */
  resizing?: boolean;
  /** Shown as a drawer on small screens, with a close button instead of collapse. */
  drawer: boolean;
  onToggleCollapsed: () => void;
  onClose: () => void;
  onOpen: (id: SectionId) => void;
  /** The Chats list (search and recent chats), shown to teachers. */
  chats?: ReactNode;
  /** Operators: look at the app as a student. */
  onStudentView: (() => void) | null;
}

/** The old app's left panel: brand, New chat, Workspace, Chats, Settings and the account menu. */
export function Sidebar({
  me,
  active,
  collapsed,
  width,
  resizing = false,
  drawer,
  onToggleCollapsed,
  onClose,
  onOpen,
  chats,
  onStudentView,
}: SidebarProps) {
  const accountType = me.user.accountType ?? 'teacher';
  const teacher = accountType === 'teacher';
  const narrow = collapsed && !drawer;
  const canAdmin = me.platformRoles.includes('operator');
  const workspace = me.schools[0];
  const workspaceName = workspace?.name ?? DEFAULT_PLATFORM_BRANDING.name;

  return (
    <nav
      aria-label={t('shell.navigation')}
      className={`flex h-full min-h-0 flex-col border-kiwi-border border-r bg-kiwi-sidebar px-2.5 pt-3 pb-2.5 ${
        resizing ? '' : 'transition-[width] duration-200 ease-out'
      } ${drawer ? 'w-[min(100vw,17.5rem)] max-w-[85vw]' : narrow ? 'w-[4.25rem]' : 'w-[15.5rem]'}`}
      style={drawer || narrow ? undefined : { width }}
    >
      <div className={`mb-3 flex shrink-0 items-center ${narrow ? 'flex-col gap-2' : 'gap-1.5'}`}>
        <a
          href="/"
          title={t('shell.toWebsite')}
          className={`flex min-w-0 items-center gap-2.5 rounded-xl p-1 hover:bg-kiwi-hover ${
            narrow ? 'w-full justify-center' : 'flex-1'
          }`}
        >
          {workspace?.logoVersion ? (
            <img
              src={logoUrl(workspace.id, workspace.logoVersion)}
              alt=""
              className="size-8 shrink-0 rounded-[10px] bg-white object-contain shadow-sm"
            />
          ) : (
            <span
              className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-brand-500 font-semibold text-[13px] text-white shadow-sm"
              style={workspace?.brandColor ? { backgroundColor: workspace.brandColor } : undefined}
            >
              {workspaceName.slice(0, 1).toUpperCase()}
            </span>
          )}
          {!narrow && (
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold text-[13px] leading-tight tracking-tight">
                {workspaceName}
              </span>
              <span className="block truncate text-[11px] text-kiwi-muted leading-tight">
                {t(teacher ? 'shell.teacherWorkspace' : 'shell.studentWorkspace')}
              </span>
            </span>
          )}
        </a>
        {drawer ? (
          <button
            type="button"
            onClick={onClose}
            aria-label={t('shell.closeMenu')}
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-2xl border border-kiwi-border hover:bg-kiwi-hover"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label={t(collapsed ? 'shell.expand' : 'shell.collapse')}
            title={`${t(collapsed ? 'shell.expand' : 'shell.collapse')} (${t('shell.collapseShortcut')})`}
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-kiwi-muted hover:bg-kiwi-hover hover:text-kiwi-text"
          >
            <ChevronLeft
              aria-hidden="true"
              className={`size-4 transition-transform duration-200 ${collapsed ? 'rotate-180' : ''}`}
            />
          </button>
        )}
      </div>

      {teacher && (
        <button
          type="button"
          onClick={() => onOpen('ai-chat')}
          title={`${t('shell.newChat')} (${t('shell.newChatShortcut')})`}
          aria-current={active === 'ai-chat' ? 'page' : undefined}
          className={`mb-1.5 flex shrink-0 items-center gap-2 overflow-hidden rounded-xl border border-kiwi-border bg-kiwi-surface font-semibold text-[13px] shadow-sm hover:bg-kiwi-hover ${
            narrow ? 'mx-auto size-9 justify-center' : 'w-full px-2.5 py-2'
          }`}
        >
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-500 text-white">
            <Plus aria-hidden="true" className="size-3.5" />
          </span>
          {!narrow && (
            <span className="min-w-0 flex-1 truncate text-left">{t('shell.newChat')}</span>
          )}
          {!narrow && (
            <kbd className="hidden shrink-0 rounded-md border border-kiwi-border bg-kiwi-surface-muted px-1.5 py-0.5 font-medium font-sans text-[10px] text-kiwi-muted sm:inline">
              {t('shell.newChatShortcut')}
            </kbd>
          )}
        </button>
      )}

      <div className="mb-1.5 min-h-0 overflow-y-auto">
        {!narrow && (
          <p className="mb-0.5 px-1 font-medium text-[10px] text-kiwi-muted uppercase tracking-[0.08em]">
            {t('shell.workspace')}
          </p>
        )}
        <ul className={`flex flex-col ${narrow ? 'items-center gap-0.5' : 'gap-px'}`}>
          {workspaceNav(accountType, permissionsIn(me.schools)).map((id) => {
            const section = SECTIONS[id];
            const current = active === id;
            return (
              <li key={id} className="w-full">
                <a
                  href={`/app/${id}`}
                  title={t(section.title)}
                  aria-current={current ? 'page' : undefined}
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                    e.preventDefault();
                    onOpen(id);
                  }}
                  className={`${LINK} ${narrow ? 'justify-center px-0' : ''} ${
                    current ? 'bg-kiwi-hover font-medium text-kiwi-text' : 'text-kiwi-text-2'
                  }`}
                >
                  <SectionIcon name={section.icon} className="size-4 shrink-0 opacity-85" />
                  {narrow ? (
                    <span className="sr-only">{t(section.title)}</span>
                  ) : (
                    <span className="min-w-0 flex-1 truncate">{t(section.title)}</span>
                  )}
                </a>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {teacher && !narrow && chats}
      </div>

      <div className="mt-2 grid min-w-0 shrink-0 gap-0.5 border-kiwi-border border-t pt-2">
        <a
          href="/app/settings"
          title={t('section.settings')}
          aria-current={active === 'settings' ? 'page' : undefined}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
            e.preventDefault();
            onOpen('settings');
          }}
          className={`flex w-full items-center rounded-lg p-1.5 hover:bg-kiwi-hover active:scale-[0.96] ${
            narrow ? 'justify-center' : 'gap-2.5'
          } ${active === 'settings' ? 'bg-kiwi-hover' : ''}`}
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-[8px] border border-kiwi-border bg-kiwi-surface text-kiwi-muted">
            <SectionIcon name="settings" />
          </span>
          {narrow ? (
            <span className="sr-only">{t('section.settings')}</span>
          ) : (
            <span className="min-w-0 flex-1 truncate font-medium text-[13px]">
              {t('section.settings')}
            </span>
          )}
        </a>
        <AccountMenu
          me={me}
          collapsed={narrow}
          onAdmin={canAdmin ? () => onOpen('admin') : null}
          onQuestionBank={teacher ? () => onOpen('question-bank-review') : null}
          onStudentView={onStudentView}
        />
      </div>
    </nav>
  );
}
