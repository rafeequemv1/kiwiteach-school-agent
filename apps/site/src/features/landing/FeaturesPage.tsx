import {
  BookOpen,
  ClipboardList,
  GraduationCap,
  Layers,
  LineChart,
  MessageSquare,
  MonitorSmartphone,
  School,
} from 'lucide-react';
import type React from 'react';
import { useState } from 'react';
import {
  FEATURE_CATEGORIES,
  FEATURES_CTA,
  FEATURES_PAGE_INTRO,
  FEATURES_WHATS_NEW,
  type FeatureCategory,
} from './featuresContent';
import { LandingCtaButton } from './LandingCtaButton';

const CATEGORY_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  'plan-teach': BookOpen,
  'create-tests': ClipboardList,
  'school-agent': MessageSquare,
  'run-exams': MonitorSmartphone,
  'student-practice': GraduationCap,
  insights: LineChart,
  schools: School,
};

function SignupCtaCard({
  isLoggedIn,
  onSignUpClick,
  onLoginClick,
  onDashboardClick,
}: {
  isLoggedIn?: boolean;
  onSignUpClick?: () => void;
  onLoginClick?: () => void;
  onDashboardClick?: () => void;
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-6 shadow-xs">
      <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <Layers className="h-5 w-5" aria-hidden />
      </div>
      <h2 className="font-heading text-lg font-semibold leading-snug text-foreground">
        {isLoggedIn ? FEATURES_CTA.loggedInTitle : FEATURES_CTA.title}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        {isLoggedIn ? FEATURES_CTA.loggedInBody : FEATURES_CTA.body}
      </p>
      <div className="mt-5 flex flex-col gap-2.5">
        {isLoggedIn ? (
          <LandingCtaButton className="w-full" onClick={onDashboardClick}>
            {FEATURES_CTA.dashboardLabel}
          </LandingCtaButton>
        ) : (
          <>
            <LandingCtaButton className="w-full" onClick={onSignUpClick}>
              {FEATURES_CTA.primaryLabel}
            </LandingCtaButton>
            <button
              type="button"
              onClick={onLoginClick}
              className="w-full rounded-full border border-border bg-background py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
            >
              {FEATURES_CTA.secondaryLabel}
            </button>
          </>
        )}
      </div>
      <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
        Built for NEET &amp; board-science teachers in schools and coaching centres across India.
      </p>
    </div>
  );
}

function CategoryContent({ category }: { category: FeatureCategory }) {
  const Icon = CATEGORY_ICONS[category.id] ?? Layers;

  return (
    <div>
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground">
          <Icon className="h-5 w-5" aria-hidden />
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            {category.audience}
          </p>
          <h2 className="mt-1 font-heading text-2xl font-semibold tracking-tight text-foreground md:text-3xl">
            {category.title}
          </h2>
        </div>
      </div>
      <p className="mt-5 text-base leading-relaxed text-muted-foreground md:text-lg">
        {category.summary}
      </p>
      <ul className="mt-8 space-y-4">
        {category.highlights.map((item) => (
          <li key={item.title} className="rounded-xl border border-border bg-background p-4 md:p-5">
            <h3 className="font-heading text-base font-semibold text-foreground md:text-lg">
              {item.title}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground md:text-base">
              {item.description}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

export interface FeaturesPageProps {
  onBackHome?: () => void;
  onSignUpClick?: () => void;
  onLoginClick?: () => void;
  onDashboardClick?: () => void;
  isLoggedIn?: boolean;
}

const FeaturesPage: React.FC<FeaturesPageProps> = ({
  onBackHome,
  onSignUpClick,
  onLoginClick,
  onDashboardClick,
  isLoggedIn,
}) => {
  const [activeId, setActiveId] = useState(FEATURE_CATEGORIES[0]?.id ?? '');

  const activeCategory = FEATURE_CATEGORIES.find((c) => c.id === activeId) ?? FEATURE_CATEGORIES[0];

  return (
    <article className="w-full">
      <header className="border-b border-border bg-background px-4 pb-10 pt-32 md:px-6 md:pt-28">
        <div className="mx-auto max-w-6xl">
          {onBackHome ? (
            <button
              type="button"
              onClick={onBackHome}
              className="mb-6 inline-flex text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              ← Back to home
            </button>
          ) : null}
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Features
          </p>
          <h1 className="mt-2 font-heading text-3xl font-semibold tracking-tight text-foreground md:text-5xl">
            {FEATURES_PAGE_INTRO.title}
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground md:text-lg">
            {FEATURES_PAGE_INTRO.description}
          </p>
          <ul className="mt-8 grid list-none grid-cols-1 gap-3 sm:grid-cols-2">
            {FEATURES_WHATS_NEW.map((item) => (
              <li key={item.title} className="rounded-xl border border-border bg-white p-4">
                <p className="text-[11px] font-bold uppercase tracking-wide text-black/60">
                  Latest
                </p>
                <h2 className="mt-1 font-heading text-base font-semibold text-black">
                  {item.title}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-zinc-600">{item.description}</p>
              </li>
            ))}
          </ul>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-10 md:px-6 md:py-14">
        <div className="lg:grid lg:grid-cols-[minmax(0,220px)_minmax(0,1fr)_minmax(0,280px)] lg:gap-10 xl:gap-14">
          {/* Left — category list */}
          <nav
            aria-label="Feature categories"
            className="mb-8 lg:mb-0 lg:sticky lg:top-28 lg:self-start"
          >
            <p className="mb-3 text-[13px] font-bold uppercase tracking-wide text-black">
              Table of contents
            </p>
            <ul className="flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:gap-1 lg:overflow-visible lg:pb-0">
              {FEATURE_CATEGORIES.map((cat) => {
                const isActive = cat.id === activeId;
                const Icon = CATEGORY_ICONS[cat.id] ?? Layers;
                return (
                  <li key={cat.id} className="shrink-0 lg:shrink">
                    <button
                      type="button"
                      onClick={() => setActiveId(cat.id)}
                      aria-current={isActive ? 'true' : undefined}
                      className={`flex w-full min-w-[200px] flex-col items-start rounded-xl border px-3 py-3 text-left transition-colors lg:min-w-0 lg:flex-row lg:items-center lg:gap-3 lg:px-3 lg:py-2.5 ${
                        isActive
                          ? 'border-black bg-zinc-100 text-black'
                          : 'border-transparent bg-muted/40 text-black hover:bg-muted'
                      }`}
                    >
                      <Icon className="mb-1 h-4 w-4 shrink-0 text-black lg:mb-0" aria-hidden />
                      <span>
                        <span className="block text-[15px] font-semibold leading-snug text-black">
                          {cat.navHint}
                        </span>
                        <span className="mt-0.5 hidden text-xs font-medium text-black/65 lg:block">
                          {cat.audience}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>

          {/* Centre — selected category detail */}
          <div id={`feature-cat-${activeCategory?.id}`} className="min-w-0">
            {activeCategory ? (
              <CategoryContent key={activeCategory.id} category={activeCategory} />
            ) : null}
          </div>

          {/* Right — signup CTA */}
          <aside className="mt-10 lg:mt-0 lg:sticky lg:top-28 lg:self-start">
            <SignupCtaCard
              isLoggedIn={isLoggedIn}
              onSignUpClick={onSignUpClick}
              onLoginClick={onLoginClick}
              onDashboardClick={onDashboardClick}
            />
          </aside>
        </div>
      </div>
    </article>
  );
};

export default FeaturesPage;
