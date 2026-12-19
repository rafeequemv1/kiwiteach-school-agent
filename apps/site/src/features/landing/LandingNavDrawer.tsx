import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { Dispatch, SetStateAction } from 'react';
import { ExamMenuLink } from './LandingSiteHeader';
import { landingNavIdToHref } from './landingRoutes';
import { EXAM_MENU, landingNavLinks } from './theme';

/** Mobile navigation drawer. */
export function LandingNavDrawer({
  navDrawerOpen,
  setNavDrawerOpen,
  isLandingNavLinkActive,
  goToTab,
}: {
  navDrawerOpen: boolean;
  setNavDrawerOpen: Dispatch<SetStateAction<boolean>>;
  isLandingNavLinkActive: (linkId: string) => boolean;
  goToTab: (tabId: string) => void;
}) {
  return (
    <AnimatePresence>
      {navDrawerOpen && (
        <>
          <motion.button
            key="landing-nav-backdrop"
            type="button"
            aria-label="Close menu"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-60 bg-zinc-900/35"
            onClick={() => setNavDrawerOpen(false)}
          />
          <motion.aside
            key="landing-nav-panel"
            id="landing-nav-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Site pages"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 320 }}
            className="fixed right-0 top-0 z-61 flex h-full w-[min(22rem,calc(100vw-1rem))] max-w-md flex-col border-l border-zinc-200 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Menu</p>
              <button
                type="button"
                onClick={() => setNavDrawerOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-200 text-zinc-600 transition-colors hover:bg-zinc-50"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" strokeWidth={2} />
              </button>
            </div>
            <nav className="flex flex-1 flex-col gap-1 overflow-y-auto p-4 pb-10">
              {landingNavLinks.map((link) => {
                if (link.id === 'exams') {
                  return EXAM_MENU.map((group) => (
                    <div key={group.title} className="my-1 border-y border-zinc-100 py-2">
                      <p className="px-4 pb-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                        {group.title}
                      </p>
                      {[group.hub, ...group.items].map((item, i) => (
                        <ExamMenuLink
                          key={item.href}
                          item={item}
                          strong={i === 0}
                          active={item.tab ? isLandingNavLinkActive(item.tab) : false}
                          goToTab={(tab) => {
                            setNavDrawerOpen(false);
                            goToTab(tab);
                          }}
                          className="block rounded-lg px-4 py-2.5 text-left text-base no-underline transition-colors"
                        />
                      ))}
                    </div>
                  ));
                }
                const isActive = isLandingNavLinkActive(link.id);
                return (
                  <a
                    key={link.id}
                    href={landingNavIdToHref(link.id)}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={(e) => {
                      e.preventDefault();
                      goToTab(link.id);
                    }}
                    className={`rounded-lg px-4 py-3.5 text-left text-base font-medium transition-colors no-underline ${
                      isActive
                        ? 'bg-primary text-primary-foreground'
                        : 'text-zinc-900 hover:bg-zinc-100'
                    }`}
                  >
                    {link.label}
                  </a>
                );
              })}
            </nav>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
