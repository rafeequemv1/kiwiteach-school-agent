import { type ResponseOf, routes } from '@kiwiteach/shared';
import { ChevronLeft, ChevronRight, LogOut, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { t } from '../../i18n';
import { api } from '../../lib/api';
import { useResetSession } from '../auth/use-me';
import { pathForSection, usePath } from '../shell/route';
import { MemoryPanel } from '../skills/memory-panel';
import { SkillsPanel } from '../skills/skills-panel';
import { SectionHead, Unavailable } from './box';
import { ProfileTab } from './profile-tab';
import { AllowanceTab, BrandingTab, InstitutesTab, TeamTab } from './school-tabs';
import { pathForTab, type SettingsTab, type TabInfo, tabFromPath, tabsFor } from './tabs';

type Me = ResponseOf<typeof routes.me>;

/**
 * The old app's Settings modal (features/settings/SettingsView.tsx): a large
 * centred card over the dimmed workspace, sections on the left. Each section
 * has its own address, so /app/skills opens it on Skills.
 */
export function SettingsModal({ me }: { me: Me }) {
  const [path, navigate] = usePath();
  const tabs = tabsFor(me.user.accountType ?? 'teacher');
  const wanted = tabFromPath(path);
  const tab = tabs.some((x) => x.id === wanted) ? wanted : 'profile';
  const [collapsed, setCollapsed] = useState(false);
  const managed = me.schools.filter((s) => s.role === 'owner' || s.role === 'admin');
  const [schoolId, setSchoolId] = useState(managed[0]?.id ?? '');
  const school = managed.find((s) => s.id === schoolId) ?? managed[0] ?? null;
  const close = () => navigate(pathForSection('ai-chat'));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') navigate(pathForSection('ai-chat'));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate]);

  const pick = (id: SettingsTab) => navigate(pathForTab(id), { replace: true });

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-3 backdrop-blur-[2px] sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={t('section.settings')}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="flex h-[min(860px,92vh)] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-kiwi-border bg-kiwi-surface shadow-2xl shadow-black/20">
        <header className="shrink-0 border-kiwi-border border-b px-4 py-2.5 md:px-5">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h1 className="font-semibold text-base text-kiwi-text tracking-tight">
                {t('section.settings')}
              </h1>
              <p className="text-[12px] text-kiwi-muted">{t('wsSettings.subtitle')}</p>
            </div>
            <div className="flex items-center gap-2">
              {managed.length > 1 && (
                <select
                  value={school?.id ?? ''}
                  onChange={(e) => setSchoolId(e.target.value)}
                  className="h-8 max-w-[11rem] rounded-md border border-kiwi-border bg-kiwi-surface px-2 font-medium text-[11px] text-kiwi-text outline-none"
                  title={t('wsSettings.activeSchool')}
                  aria-label={t('wsSettings.activeSchool')}
                >
                  {managed.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              )}
              <SignOutButton />
              <button
                type="button"
                onClick={close}
                className="inline-flex size-8 items-center justify-center rounded-md border border-kiwi-border text-kiwi-muted hover:bg-kiwi-hover hover:text-kiwi-text"
                title={t('wsSettings.close')}
                aria-label={t('wsSettings.close')}
              >
                <X aria-hidden="true" className="size-5" />
              </button>
            </div>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-hidden">
          <div className="flex h-full min-h-0 w-full flex-col gap-3 px-4 py-3 md:flex-row md:gap-4 md:px-5 md:py-4">
            <nav
              className={`hidden shrink-0 flex-col gap-0.5 border-kiwi-border border-r pr-3 md:flex ${
                collapsed ? 'w-16' : 'w-44'
              }`}
              aria-label={t('wsSettings.sections')}
            >
              <button
                type="button"
                onClick={() => setCollapsed((v) => !v)}
                className="mb-2 inline-flex size-7 items-center justify-center self-end rounded-md border border-kiwi-border bg-kiwi-surface text-kiwi-muted hover:bg-kiwi-hover"
                title={t(collapsed ? 'wsSettings.expand' : 'wsSettings.collapse')}
                aria-label={t(collapsed ? 'wsSettings.expand' : 'wsSettings.collapse')}
              >
                {collapsed ? (
                  <ChevronRight aria-hidden="true" className="size-4" />
                ) : (
                  <ChevronLeft aria-hidden="true" className="size-4" />
                )}
              </button>
              {tabs.map((x) => (
                <NavButton
                  key={x.id}
                  tab={x}
                  active={tab === x.id}
                  collapsed={collapsed}
                  onPick={pick}
                />
              ))}
            </nav>

            <div className="grid shrink-0 grid-cols-2 gap-1 md:hidden">
              {tabs.map((x) => (
                <NavButton
                  key={x.id}
                  tab={x}
                  active={tab === x.id}
                  collapsed={false}
                  onPick={pick}
                />
              ))}
            </div>

            <div className="min-h-0 min-w-0 flex-1 overflow-y-auto">
              <Content tab={tab} me={me} school={school} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function NavButton({
  tab,
  active,
  collapsed,
  onPick,
}: {
  tab: TabInfo;
  active: boolean;
  collapsed: boolean;
  onPick: (id: SettingsTab) => void;
}) {
  const Icon = tab.icon;
  const label = t(tab.label);
  return (
    <button
      type="button"
      onClick={() => onPick(tab.id)}
      title={label}
      aria-current={active ? 'page' : undefined}
      className={`flex w-full items-center rounded-md px-3 py-2 text-left text-sm transition-colors ${
        collapsed ? 'justify-center gap-0' : 'gap-2.5'
      } ${
        active
          ? 'bg-zinc-900 text-white shadow-sm dark:bg-white dark:text-zinc-900'
          : 'text-kiwi-text-2 hover:bg-kiwi-hover'
      }`}
    >
      <Icon aria-hidden="true" className="size-5 shrink-0 opacity-90" />
      {!collapsed && <span className="font-medium">{label}</span>}
    </button>
  );
}

type School = Me['schools'][number];

function Content({ tab, me, school }: { tab: SettingsTab; me: Me; school: School | null }) {
  switch (tab) {
    case 'profile':
      return <ProfileTab me={me} />;
    case 'branding':
      return <BrandingTab school={school} />;
    case 'institutes':
      return <InstitutesTab me={me} school={school} />;
    case 'team':
      return <TeamTab me={me} school={school} />;
    case 'skills':
      return <SkillsPanel />;
    case 'memory':
      return <MemoryPanel />;
    case 'allowance':
      return <AllowanceTab school={school} />;
    case 'database':
      return <Soon title={t('wsSettings.nav.database')} text={t('wsSettings.databaseSoon')} />;
    case 'mcp':
      return <Soon title={t('wsSettings.nav.mcp')} text={t('wsSettings.mcpSoon')} />;
  }
}

function Soon({ title, text }: { title: string; text: string }) {
  return (
    <div className="grid gap-4">
      <SectionHead title={title} />
      <Unavailable title={t('wsSettings.notAvailable')} text={text} />
    </div>
  );
}

/** The same sign-out as the sidebar's account menu (features/shell/account-menu.tsx). */
function SignOutButton() {
  const resetSession = useResetSession();
  const [leaving, setLeaving] = useState(false);
  async function signOut() {
    setLeaving(true);
    await api(routes.signOut).catch(() => undefined);
    await resetSession();
  }
  return (
    <button
      type="button"
      onClick={() => void signOut()}
      disabled={leaving}
      className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md border border-kiwi-border bg-kiwi-surface px-2.5 font-medium text-[11px] text-red-700 shadow-sm hover:bg-red-50 disabled:opacity-60 dark:text-red-300 dark:hover:bg-red-950"
    >
      <LogOut aria-hidden="true" className="size-3.5" />
      {t(leaving ? 'wsSettings.signingOut' : 'wsSettings.signOut')}
    </button>
  );
}
