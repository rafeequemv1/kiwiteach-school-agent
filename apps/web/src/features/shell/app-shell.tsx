import type { ResponseOf, routes } from '@kiwiteach/shared';
import { Menu } from 'lucide-react';
import { type ReactNode, Suspense, useEffect, useState } from 'react';
import { t } from '../../i18n';
import { CenteredMessage } from '../../ui';
import { ChatRecents } from '../ai-chat/chat-recents';
import { printTarget, TESTS_PATH } from '../class-tests/paths';
import { DemoBanner } from '../demo/demo-banner';
import { MOCK_PATH, mockTarget } from '../mock-tests/use-mock-tests';
import { TAKE_PATH, takeTarget } from '../online-tests/paths';
import { InstallBanner, UpdatePrompt } from '../pwa/pwa-prompts';
import { ComingSoon } from './coming-soon';
import {
  Admin,
  AiChat,
  ClassTests,
  ExamTake,
  MockTake,
  MockTests,
  OnlineExams,
  OnlineTests,
  Overview,
  PrintPaper,
  QuestionBank,
  Reports,
  Settings,
  Skills,
  Students,
} from './lazy-sections';
import { pathForSection, sectionFromPath, usePath } from './route';
import { canOpen, homeSection, permissionsIn, SECTIONS, type SectionId } from './sections';
import { Sidebar } from './sidebar';
import { useBrandColors, usePlatformBranding } from './use-platform-branding';

type Me = ResponseOf<typeof routes.me>;

/** A section's code arriving: the same loading line as everywhere else. */
function Loading({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<CenteredMessage>{t('common.loading')}</CenteredMessage>}>
      {children}
    </Suspense>
  );
}

const COLLAPSED_KEY = 'kiwi_sidebar_collapsed';

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
}

/** The signed-in app: the old dashboard's frame, with each section at /app/<section>. */
export function AppShell({ me }: { me: Me }) {
  const accountType = me.user.accountType ?? 'teacher';
  const operator = me.platformRoles.includes('operator');
  const [path, navigate] = usePath();
  const requested = sectionFromPath(path);
  const perms = permissionsIn(me.schools);
  const active =
    requested && canOpen(requested, accountType, operator, perms)
      ? requested
      : homeSection(accountType);
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // /app, an unknown section, or one this person cannot open: show their home at its own address.
  useEffect(() => {
    if (requested !== active) navigate(pathForSection(active), { replace: true });
  }, [requested, active, navigate]);

  const platform = usePlatformBranding();
  useBrandColors(platform);
  useEffect(() => {
    document.title = `${t(SECTIONS[active].title)} · ${platform.name}`;
  }, [active, platform.name]);

  // Ctrl K / Cmd K starts a new chat, as in the old app.
  useEffect(() => {
    if (accountType !== 'teacher') return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        navigate(pathForSection('ai-chat'));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [accountType, navigate]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setDrawerOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen]);

  function open(id: SectionId) {
    navigate(pathForSection(id));
    setDrawerOpen(false);
  }

  function toggleCollapsed() {
    setCollapsed((was) => {
      try {
        localStorage.setItem(COLLAPSED_KEY, was ? '0' : '1');
      } catch {
        // Not remembered; fine.
      }
      return !was;
    });
  }

  const sidebarProps = {
    me,
    active,
    onOpen: open,
    onToggleCollapsed: toggleCollapsed,
    chats: <ChatRecents me={me} onOpened={() => setDrawerOpen(false)} />,
  };

  // A test paper to print gets the whole page, without the app frame.
  const print = active === 'paper-tests' ? printTarget(path) : null;
  const printSchool = print && me.schools.find((s) => s.id === print.schoolId);
  if (print && printSchool) {
    return (
      <Loading>
        <PrintPaper
          schoolId={print.schoolId}
          schoolName={printSchool.name}
          testId={print.testId}
          onBack={() => navigate(`${TESTS_PATH}/${print.schoolId}/${print.testId}`)}
        />
      </Loading>
    );
  }

  // A running online test gets the whole page too, so nothing distracts from it.
  const take = active === 'online-tests' ? takeTarget(path) : null;
  if (take?.view === 'take') {
    return (
      <Loading>
        <ExamTake code={take.code} onExit={() => navigate(`${TAKE_PATH}/${take.code}`)} />
      </Loading>
    );
  }

  const mock = active === 'mock-tests' ? mockTarget(path) : null;
  if (mock?.view === 'take') {
    return (
      <Loading>
        <MockTake
          testId={mock.testId}
          onDone={(attemptId) => navigate(`${MOCK_PATH}/results/${attemptId}`, { replace: true })}
          onBack={() => navigate(MOCK_PATH)}
        />
      </Loading>
    );
  }

  return (
    <div className="flex h-dvh min-h-0 bg-kiwi-bg">
      <div className="hidden h-full lg:block">
        <Sidebar {...sidebarProps} collapsed={collapsed} drawer={false} onClose={() => undefined} />
      </div>

      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label={t('shell.closeMenu')}
            className="absolute inset-0 bg-black/30"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="relative h-full w-fit shadow-xl">
            <Sidebar
              {...sidebarProps}
              collapsed={false}
              drawer
              onClose={() => setDrawerOpen(false)}
            />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <DemoBanner me={me} />
        <InstallBanner />
        <UpdatePrompt />
        <header className="flex shrink-0 items-center gap-3 border-kiwi-border border-b bg-kiwi-sidebar px-3 py-2 lg:hidden">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label={t('shell.openMenu')}
            aria-expanded={drawerOpen}
            className="inline-flex size-10 items-center justify-center rounded-xl border border-kiwi-border hover:bg-kiwi-hover"
          >
            <Menu aria-hidden="true" className="size-5" />
          </button>
          <span className="truncate font-semibold text-[15px]">{t(SECTIONS[active].title)}</span>
        </header>
        <main className="min-h-0 flex-1 overflow-y-auto bg-kiwi-bg">
          <Loading>
            {active === 'ai-chat' ? (
              <AiChat me={me} />
            ) : active === 'overview' ? (
              <Overview me={me} />
            ) : active === 'paper-tests' ? (
              <ClassTests me={me} />
            ) : active === 'online-exams' ? (
              <OnlineExams me={me} />
            ) : active === 'online-tests' ? (
              <OnlineTests />
            ) : active === 'students' ? (
              <Students me={me} />
            ) : active === 'reports' ? (
              <Reports me={me} />
            ) : active === 'question-bank-review' ? (
              <QuestionBank me={me} />
            ) : active === 'mock-tests' ? (
              <MockTests />
            ) : active === 'skills' ? (
              <Skills />
            ) : active === 'settings' ? (
              <Settings me={me} />
            ) : active === 'admin' ? (
              <Admin />
            ) : (
              <ComingSoon section={SECTIONS[active]} />
            )}
          </Loading>
        </main>
      </div>
    </div>
  );
}
