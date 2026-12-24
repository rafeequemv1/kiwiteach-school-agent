import { DEFAULT_PLATFORM_BRANDING, type ResponseOf, type routes } from '@kiwiteach/shared';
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
  ChapterTests,
  ClassTests,
  ExamTake,
  MockTake,
  MockTests,
  MyResults,
  OnlineExams,
  OnlineTests,
  Overview,
  PastPapers,
  PrintPaper,
  QuestionBank,
  Reports,
  Settings,
  Skills,
  StudentHome,
  Students,
} from './lazy-sections';
import { SIDEBAR, useSidebarWidth } from './panel-width';
import { ResizeHandle } from './resize-handle';
import { pathForSection, sectionFromPath, usePath } from './route';
import { canOpen, homeSection, permissionsIn, SECTIONS, type SectionId } from './sections';
import { Sidebar } from './sidebar';
import { StudentTabs } from './student-tabs';
import { StudentViewBar, useStudentView } from './student-view';

type Me = ResponseOf<typeof routes.me>;

/** A section's code arriving: the same loading line as everywhere else. */
function Loading({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<CenteredMessage>{t('common.loading')}</CenteredMessage>}>
      {children}
    </Suspense>
  );
}

/** The signed-in app: the old dashboard's frame, with each section at /app/<section>. */
export function AppShell({ me: self }: { me: Me }) {
  const [path, navigate] = usePath();
  const view = useStudentView(self, navigate);
  const me = view.me;
  const accountType = me.user.accountType ?? 'teacher';
  const operator = me.platformRoles.includes('operator');
  const requested = sectionFromPath(path);
  const perms = permissionsIn(me.schools);
  const active =
    requested && canOpen(requested, accountType, operator, perms)
      ? requested
      : homeSection(accountType);
  // Admin has its own left panel, so on a wide screen the app's one is hidden there.
  const inAdmin = active === 'admin';
  const sidebar = useSidebarWidth();
  const [resizing, setResizing] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // /app, an unknown section, or one this person cannot open: show their home at its own address.
  useEffect(() => {
    if (requested !== active) navigate(pathForSection(active), { replace: true });
  }, [requested, active, navigate]);

  useEffect(() => {
    document.title = `${t(SECTIONS[active].title)} · ${DEFAULT_PLATFORM_BRANDING.name}`;
  }, [active]);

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

  // Ctrl B / Cmd B folds or opens the left panel, except in an editor, where it means bold.
  const toggleSidebar = sidebar.toggle;
  useEffect(() => {
    if (inAdmin) return;
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== 'b')
        return;
      if (e.target instanceof HTMLElement && e.target.isContentEditable) return;
      if (!window.matchMedia('(min-width: 1024px)').matches) return;
      e.preventDefault();
      toggleSidebar();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggleSidebar, inAdmin]);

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

  const sidebarProps = {
    me,
    active,
    onOpen: open,
    onToggleCollapsed: sidebar.toggle,
    onStudentView: view.on ? null : view.enter,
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
      {!inAdmin && (
        <div className="relative hidden h-full shrink-0 lg:block">
          <Sidebar
            {...sidebarProps}
            collapsed={sidebar.collapsed}
            width={sidebar.width}
            resizing={resizing}
            drawer={false}
            onClose={() => undefined}
          />
          <ResizeHandle
            label={t('shell.resize')}
            value={sidebar.collapsed ? SIDEBAR.strip : sidebar.width}
            min={SIDEBAR.strip}
            max={SIDEBAR.max}
            onDrag={sidebar.dragTo}
            onDragging={setResizing}
            onStep={sidebar.step}
            onReset={sidebar.reset}
            className="-right-1"
          />
        </div>
      )}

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
        {view.on && <StudentViewBar onLeave={view.leave} />}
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
            ) : active === 'home' ? (
              <StudentHome me={me} />
            ) : active === 'past-papers' ? (
              <PastPapers />
            ) : active === 'chapter-tests' ? (
              <ChapterTests />
            ) : active === 'results' ? (
              <MyResults />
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
        {accountType === 'student' && <StudentTabs active={active} onOpen={open} />}
      </div>
    </div>
  );
}
