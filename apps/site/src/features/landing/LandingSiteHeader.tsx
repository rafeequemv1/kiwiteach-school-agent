import { ChevronDown, ChevronRight, Layout, Menu, X } from 'lucide-react';
import { type Dispatch, type SetStateAction, useState } from 'react';
import { KiwiTeachLogoMark } from './KiwiTeachLogoMark';
import { LandingCtaButton } from './LandingCtaButton';
import type { PushMarketingRoute } from './landingPageShared';
import { landingNavIdToHref } from './landingRoutes';
import { type LandingMarketingTab, pathForMarketingTab } from './marketingRoutes';
import { EXAM_MENU, type ExamMenuItem, landingNavLinks } from './theme';

/** Fixed top bar: logo, primary navigation with dropdowns, sign-in and the drawer toggle. */
export function LandingSiteHeader({
  activeTab,
  pushMarketingRoute,
  isLandingNavLinkActive,
  goToTab,
  pagesDropdownOpen,
  isPagesDropdownActive,
  setPagesDropdownOpen,
  isLoggedIn,
  onLoginClick,
  onSignUpClick,
  onDashboardClick,
  navDrawerOpen,
  setNavDrawerOpen,
}: {
  activeTab: LandingMarketingTab;
  pushMarketingRoute: PushMarketingRoute;
  productsDropdownOpen: boolean;
  isProductsDropdownActive: boolean;
  setProductsDropdownOpen: Dispatch<SetStateAction<boolean>>;
  isLandingNavLinkActive: (linkId: string) => boolean;
  goToTab: (tabId: string) => void;
  pagesDropdownOpen: boolean;
  isPagesDropdownActive: boolean;
  setPagesDropdownOpen: Dispatch<SetStateAction<boolean>>;
  isLoggedIn: boolean | undefined;
  onLoginClick: () => void;
  onSignUpClick: () => void;
  onDashboardClick: (() => void) | undefined;
  navDrawerOpen: boolean;
  setNavDrawerOpen: Dispatch<SetStateAction<boolean>>;
}) {
  return (
    <header className="fixed top-0 z-50 w-full border-b border-zinc-200/90 bg-white shadow-[0_1px_0_0_rgba(0,0,0,0.03)]">
      <nav
        aria-label="Primary navigation"
        className="relative mx-auto flex min-h-15 w-full max-w-7xl items-center justify-between gap-3 px-3 py-2 sm:px-4 md:px-6"
      >
        <a
          href={pathForMarketingTab('home')}
          aria-current={activeTab === 'home' ? 'page' : undefined}
          onClick={(e) => {
            e.preventDefault();
            pushMarketingRoute('home');
          }}
          className="relative z-1 flex min-w-0 shrink-0 cursor-pointer items-center gap-2 sm:gap-3 no-underline"
        >
          <KiwiTeachLogoMark decorative className="h-9 w-9 sm:h-10 sm:w-10" />
          <span className="truncate text-lg font-semibold tracking-tight text-zinc-900 sm:text-xl">
            KiwiTeach
          </span>
        </a>

        <div className="pointer-events-none absolute left-1/2 top-1/2 hidden -translate-x-1/2 -translate-y-1/2 lg:flex">
          <div className="pointer-events-auto flex items-center gap-4 whitespace-nowrap xl:gap-6">
            {landingNavLinks.map((link) => {
              if (link.id === 'exams') {
                return (
                  <div key="exams-menu" className="relative">
                    <button
                      type="button"
                      aria-haspopup="menu"
                      aria-expanded={pagesDropdownOpen}
                      aria-current={isPagesDropdownActive ? 'page' : undefined}
                      onClick={() => setPagesDropdownOpen((open) => !open)}
                      onBlur={(e) => {
                        if (
                          !e.currentTarget.parentElement?.contains(e.relatedTarget as Node | null)
                        ) {
                          setPagesDropdownOpen(false);
                        }
                      }}
                      className={`inline-flex items-center gap-1.5 border-b-2 px-0.5 py-1 text-[15px] font-semibold transition-colors ${
                        isPagesDropdownActive
                          ? 'border-black text-black'
                          : 'border-transparent text-black hover:text-black'
                      }`}
                    >
                      Exams
                      <ChevronDown
                        className={`size-3.5 transition-transform ${pagesDropdownOpen ? 'rotate-180' : ''}`}
                        aria-hidden
                      />
                    </button>
                    {pagesDropdownOpen ? (
                      <ExamsMegaMenu
                        isLandingNavLinkActive={isLandingNavLinkActive}
                        goToTab={goToTab}
                      />
                    ) : null}
                  </div>
                );
              }
              const active = isLandingNavLinkActive(link.id);
              return (
                <a
                  key={link.id}
                  href={landingNavIdToHref(link.id)}
                  aria-current={active ? 'page' : undefined}
                  onClick={(e) => {
                    e.preventDefault();
                    goToTab(link.id);
                  }}
                  className={`border-b-2 px-0.5 py-1 text-[15px] font-semibold transition-colors no-underline ${
                    active
                      ? 'border-black text-black'
                      : 'border-transparent text-black hover:text-black'
                  }`}
                >
                  {link.label}
                </a>
              );
            })}
          </div>
        </div>

        <div className="relative z-1 flex shrink-0 items-center gap-1.5 sm:gap-2">
          {!isLoggedIn ? (
            <>
              <button
                type="button"
                onClick={onLoginClick}
                className="shrink-0 whitespace-nowrap rounded-full border border-zinc-200/90 bg-white px-3 py-1.5 text-xs font-semibold text-black transition-colors hover:border-[#f2c44e]/50 hover:bg-amber-50/40 sm:px-3.5 sm:text-[15px]"
              >
                Sign in
              </button>
              <LandingCtaButton
                onClick={onSignUpClick}
                className="h-10! px-5! text-xs! sm:h-11! sm:px-6! sm:text-sm!"
              >
                Get started
              </LandingCtaButton>
            </>
          ) : (
            <LandingCtaButton
              onClick={() => onDashboardClick?.()}
              className="h-9! gap-1 px-3! text-xs! sm:h-10! sm:gap-1.5 sm:px-4! sm:text-sm!"
            >
              <Layout className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden />
              Dashboard
            </LandingCtaButton>
          )}
          <button
            type="button"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-900 shadow-xs transition-colors hover:bg-zinc-50 lg:hidden sm:h-11 sm:w-11"
            aria-expanded={navDrawerOpen}
            aria-controls="landing-nav-drawer"
            aria-label={navDrawerOpen ? 'Close menu' : 'Open page menu'}
            onClick={() => setNavDrawerOpen((o) => !o)}
          >
            {navDrawerOpen ? (
              <X className="h-5 w-5" strokeWidth={2.25} />
            ) : (
              <Menu className="h-5 w-5" strokeWidth={2.25} />
            )}
          </button>
        </div>
      </nav>
    </header>
  );
}

/** One link of the Exams menu: in-app routes navigate in place; Worker pages load normally. */
export function ExamMenuLink({
  item,
  strong,
  active,
  goToTab,
  className,
}: {
  item: ExamMenuItem;
  strong?: boolean;
  active: boolean;
  goToTab: (tabId: string) => void;
  className: string;
}) {
  return (
    <a
      role="menuitem"
      href={item.href}
      aria-current={active ? 'page' : undefined}
      onClick={(e) => {
        if (!item.tab) return;
        e.preventDefault();
        goToTab(item.tab);
      }}
      className={`${className} ${strong ? 'font-semibold' : 'font-medium'} ${
        active ? 'bg-zinc-100 text-black' : 'text-zinc-800 hover:bg-zinc-50'
      }`}
    >
      {item.label}
    </a>
  );
}

/** Desktop Exams menu: exams on the left; hovering (or focusing) one shows its main pages. */
function ExamsMegaMenu({
  isLandingNavLinkActive,
  goToTab,
}: {
  isLandingNavLinkActive: (linkId: string) => boolean;
  goToTab: (tabId: string) => void;
}) {
  const [open, setOpen] = useState(0);
  const group = EXAM_MENU[open] ?? EXAM_MENU[0];
  return (
    <div
      role="menu"
      className="absolute left-1/2 top-full mt-3 flex w-[30rem] -translate-x-1/2 overflow-hidden rounded-xl border border-zinc-100 bg-white shadow-xl shadow-zinc-900/10"
      onMouseDown={(e) => e.preventDefault()}
    >
      <div className="w-44 shrink-0 border-r border-zinc-100 bg-zinc-50/70 p-2">
        {EXAM_MENU.map((g, i) => (
          <a
            key={g.title}
            role="menuitem"
            href={g.hub.href}
            onMouseEnter={() => setOpen(i)}
            onFocus={() => setOpen(i)}
            onClick={(e) => {
              if (!g.hub.tab) return;
              e.preventDefault();
              goToTab(g.hub.tab);
            }}
            className={`flex items-center justify-between rounded-lg px-3 py-2.5 no-underline transition-colors ${
              i === open ? 'bg-white shadow-xs' : 'hover:bg-white/70'
            }`}
          >
            <span>
              <span className="block text-[14px] font-semibold text-black">{g.title}</span>
              <span className="block text-xs font-medium text-zinc-500">{g.hint}</span>
            </span>
            <ChevronRight className="size-3.5 text-zinc-400" aria-hidden />
          </a>
        ))}
      </div>
      <div className="min-w-0 flex-1 p-2">
        {[group.hub, ...group.items].map((item, i) => (
          <ExamMenuLink
            key={item.href}
            item={item}
            strong={i === 0}
            active={item.tab ? isLandingNavLinkActive(item.tab) : false}
            goToTab={goToTab}
            className="block rounded-lg px-3 py-2 text-[14px] no-underline transition-colors"
          />
        ))}
      </div>
    </div>
  );
}
