import { ChevronDown, Layout, Menu, X } from 'lucide-react';
import type { Dispatch, SetStateAction } from 'react';
import { KiwiTeachLogoMark } from './KiwiTeachLogoMark';
import { LandingCtaButton } from './LandingCtaButton';
import { LANDING_PRODUCT_NAV_ITEMS } from './landingContent';
import type { PushMarketingRoute } from './landingPageShared';
import { landingNavIdToHref } from './landingRoutes';
import { type LandingMarketingTab, pathForMarketingTab } from './marketingRoutes';
import { landingNavLinks } from './theme';

/** Fixed top bar: logo, primary navigation with dropdowns, sign-in and the drawer toggle. */
export function LandingSiteHeader({
  activeTab,
  pushMarketingRoute,
  productsDropdownOpen,
  isProductsDropdownActive,
  setProductsDropdownOpen,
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
              if (link.id === 'neet' || link.id === 'test-prep' || link.id === 'mock-tests') {
                return null;
              }
              if (link.id === 'products') {
                return (
                  <div key="products-dropdown" className="relative">
                    <button
                      type="button"
                      aria-haspopup="menu"
                      aria-expanded={productsDropdownOpen}
                      aria-current={isProductsDropdownActive ? 'page' : undefined}
                      onClick={() => setProductsDropdownOpen((open) => !open)}
                      onBlur={(e) => {
                        if (
                          !e.currentTarget.parentElement?.contains(e.relatedTarget as Node | null)
                        ) {
                          setProductsDropdownOpen(false);
                        }
                      }}
                      className={`inline-flex items-center gap-1.5 border-b-2 px-0.5 py-1 text-[15px] font-semibold transition-colors ${
                        isProductsDropdownActive
                          ? 'border-black text-black'
                          : 'border-transparent text-black hover:text-black'
                      }`}
                    >
                      Products
                      <ChevronDown
                        className={`size-3.5 transition-transform ${productsDropdownOpen ? 'rotate-180' : ''}`}
                        aria-hidden
                      />
                    </button>
                    {productsDropdownOpen ? (
                      <div
                        role="menu"
                        className="absolute left-1/2 top-full mt-3 w-64 -translate-x-1/2 rounded-xl border border-zinc-100 bg-white p-1 shadow-xl shadow-zinc-900/10"
                        onMouseDown={(e) => e.preventDefault()}
                      >
                        {LANDING_PRODUCT_NAV_ITEMS.map((item) => {
                          const active = isLandingNavLinkActive(item.id);
                          return (
                            <a
                              key={item.id}
                              role="menuitem"
                              href={landingNavIdToHref(item.id)}
                              aria-current={active ? 'page' : undefined}
                              onClick={(e) => {
                                e.preventDefault();
                                goToTab(item.id);
                              }}
                              className={`block rounded-lg px-3 py-2.5 no-underline transition-colors ${
                                active ? 'bg-zinc-100' : 'hover:bg-zinc-50'
                              }`}
                            >
                              <span className="block text-[15px] font-semibold text-black">
                                {item.label}
                              </span>
                              <span className="block text-xs font-medium text-zinc-500">
                                {item.hint}
                              </span>
                            </a>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                );
              }
              if (link.id === 'neet-hub') {
                return (
                  <div key="pages-dropdown" className="relative">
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
                      NEET
                      <ChevronDown
                        className={`size-3.5 transition-transform ${pagesDropdownOpen ? 'rotate-180' : ''}`}
                        aria-hidden
                      />
                    </button>
                    {pagesDropdownOpen ? (
                      <div
                        role="menu"
                        className="absolute left-1/2 top-full mt-3 w-56 -translate-x-1/2 rounded-xl border border-zinc-100 bg-white p-1 shadow-xl shadow-zinc-900/10"
                        onMouseDown={(e) => e.preventDefault()}
                      >
                        {[
                          { id: 'neet-hub', label: 'NEET hub' },
                          { id: 'neet', label: 'Past papers' },
                          { id: 'mock-tests', label: 'Mock tests' },
                          { id: 'test-prep', label: 'For coaching centres' },
                        ].map((item) => {
                          const active = isLandingNavLinkActive(item.id);
                          return (
                            <a
                              key={item.id}
                              role="menuitem"
                              href={landingNavIdToHref(item.id)}
                              aria-current={active ? 'page' : undefined}
                              onClick={(e) => {
                                e.preventDefault();
                                goToTab(item.id);
                              }}
                              className={`block rounded-lg px-3 py-2.5 text-[15px] font-semibold no-underline transition-colors ${
                                active ? 'bg-zinc-100 text-black' : 'text-black hover:bg-zinc-50'
                              }`}
                            >
                              {item.label}
                            </a>
                          );
                        })}
                      </div>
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
