import { ArrowRight, Check, ChevronRight } from 'lucide-react';
import { motion, type Variants } from 'motion/react';
import type React from 'react';
import { LandingCtaButton, LandingKeywordLine } from '../LandingCtaButton';
import { type LandingMarketingTab, pathForMarketingTab } from '../marketingRoutes';
import { landingTheme } from '../theme/landingTheme';
import type { ProductFeature, ProductStat, ProductStep } from './productContent';

/* ------------------------------------------------------------------ */
/* Shared primitives for product landing pages (KiwiScan, KiwiTable). */
/* Light, minimal, on-brand: white surfaces, navy CTA, gold keyword   */
/* underline, teal / product accent used sparingly.                    */
/* ------------------------------------------------------------------ */

export type ProductNavigate = (tab: LandingMarketingTab) => void;

export interface ProductPageAuthProps {
  isLoggedIn?: boolean;
  onSignUpClick?: () => void;
  onLoginClick?: () => void;
  onDashboardClick?: () => void;
  onNavigate?: ProductNavigate;
}

const reveal: Variants = {
  hidden: { opacity: 0, y: 18 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } },
};

export function Reveal({
  children,
  className = '',
  delay = 0,
  as = 'div',
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  as?: 'div' | 'li' | 'section' | 'article';
}) {
  const Tag = motion[as] as typeof motion.div;
  return (
    <Tag
      className={className}
      variants={reveal}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.2 }}
      transition={{ delay }}
    >
      {children}
    </Tag>
  );
}

export function ProductBreadcrumbs({
  items,
  onNavigate,
}: {
  items: Array<{ label: string; tab?: LandingMarketingTab; href?: string }>;
  onNavigate?: ProductNavigate;
}) {
  return (
    <nav aria-label="Breadcrumb" className="text-xs font-medium text-zinc-500">
      <ol className="flex flex-wrap items-center gap-1.5">
        {items.map((item, i) => {
          const last = i === items.length - 1;
          const href = item.href ?? (item.tab ? pathForMarketingTab(item.tab) : undefined);
          return (
            <li key={`${item.label}-${i}`} className="flex items-center gap-1.5">
              {href && !last ? (
                <a
                  href={href}
                  onClick={(e) => {
                    if (!item.tab || !onNavigate) return;
                    e.preventDefault();
                    onNavigate(item.tab);
                  }}
                  className="no-underline transition-colors hover:text-zinc-900"
                >
                  {item.label}
                </a>
              ) : (
                <span
                  aria-current={last ? 'page' : undefined}
                  className={last ? 'text-zinc-900' : ''}
                >
                  {item.label}
                </span>
              )}
              {!last ? <ChevronRight className="h-3 w-3 text-zinc-400" aria-hidden /> : null}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function ProductHero({
  breadcrumbs,
  logo,
  eyebrow,
  title,
  highlight,
  description,
  pills,
  primaryLabel,
  onPrimary,
  secondaryLabel,
  onSecondary,
  visual,
  footnote,
  accent = landingTheme.colors.accent,
  onNavigate,
}: {
  breadcrumbs: Array<{ label: string; tab?: LandingMarketingTab }>;
  logo: React.ReactNode;
  eyebrow: string;
  title: string;
  highlight: string;
  description: string;
  pills: readonly string[];
  primaryLabel: string;
  onPrimary?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
  visual: React.ReactNode;
  footnote?: string;
  accent?: string;
  onNavigate?: ProductNavigate;
}) {
  return (
    <header className="relative overflow-hidden border-b border-zinc-200/80 bg-white px-4 pb-14 pt-28 md:px-6 md:pb-20 md:pt-32">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(ellipse 70% 55% at 90% 10%, ${accent}1f, transparent 55%), radial-gradient(ellipse 50% 40% at 5% 95%, rgba(242,196,78,0.12), transparent 50%)`,
        }}
      />
      <div className="relative mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-14">
        <div>
          <ProductBreadcrumbs items={breadcrumbs} onNavigate={onNavigate} />
          <div className="mt-6 flex items-center gap-3">
            {logo}
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500">
              {eyebrow}
            </p>
          </div>
          <h1 className="mt-4 font-heading text-4xl font-semibold leading-[1.05] tracking-tight text-zinc-900 md:text-5xl lg:text-[3.4rem]">
            {title} <LandingKeywordLine>{highlight}</LandingKeywordLine>
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-zinc-600 md:text-lg">
            {description}
          </p>
          <ul className="mt-6 flex flex-wrap gap-2" aria-label="Highlights">
            {pills.map((pill) => (
              <li
                key={pill}
                className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700"
              >
                <Check className="h-3.5 w-3.5" style={{ color: accent }} aria-hidden />
                {pill}
              </li>
            ))}
          </ul>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <LandingCtaButton onClick={onPrimary} className="px-7!">
              {primaryLabel}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </LandingCtaButton>
            {secondaryLabel ? (
              <button
                type="button"
                onClick={onSecondary}
                className="h-12 rounded-full border border-zinc-200 bg-white px-6 text-sm font-semibold text-zinc-900 transition-colors hover:border-[#f2c44e]/60 hover:bg-amber-50/40"
              >
                {secondaryLabel}
              </button>
            ) : null}
          </div>
          {footnote ? <p className="mt-4 text-xs text-zinc-500">{footnote}</p> : null}
        </div>
        <div className="relative">{visual}</div>
      </div>
    </header>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = 'left',
  id,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  align?: 'left' | 'center';
  id?: string;
}) {
  return (
    <div className={align === 'center' ? 'mx-auto max-w-2xl text-center' : 'max-w-2xl'}>
      {eyebrow ? (
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500">{eyebrow}</p>
      ) : null}
      <h2
        id={id}
        className="mt-2 font-heading text-2xl font-semibold tracking-tight text-zinc-900 md:text-4xl"
      >
        {title}
      </h2>
      {description ? (
        <p className="mt-3 text-base leading-relaxed text-zinc-600 md:text-lg">{description}</p>
      ) : null}
    </div>
  );
}

export function FeatureGrid({
  features,
  accent,
}: {
  features: readonly ProductFeature[];
  accent: string;
}) {
  return (
    <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {features.map((f, i) => {
        const Icon = f.icon;
        return (
          <Reveal as="li" key={f.title} delay={Math.min(i * 0.05, 0.3)} className="h-full">
            <article className="flex h-full flex-col rounded-2xl border border-zinc-200 bg-white p-5 transition-shadow hover:shadow-[0_10px_30px_rgba(20,32,70,0.08)] md:p-6">
              <div
                className="flex h-10 w-10 items-center justify-center rounded-xl"
                style={{ backgroundColor: `${accent}1a`, color: accent }}
              >
                <Icon className="h-5 w-5" aria-hidden />
              </div>
              <h3 className="mt-4 font-heading text-lg font-semibold text-zinc-900">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600">{f.description}</p>
            </article>
          </Reveal>
        );
      })}
    </ul>
  );
}

export function StepsRow({ steps, accent }: { steps: readonly ProductStep[]; accent: string }) {
  return (
    <ol className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {steps.map((s, i) => (
        <Reveal as="li" key={s.title} delay={Math.min(i * 0.06, 0.3)} className="relative">
          <div className="h-full rounded-2xl border border-zinc-200 bg-zinc-50/60 p-5">
            <div className="flex items-center gap-3">
              <span
                className="flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold text-white"
                style={{ backgroundColor: landingTheme.colors.navy }}
              >
                {i + 1}
              </span>
              <span
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: accent }}
              >
                {s.kicker}
              </span>
            </div>
            <h3 className="mt-4 font-heading text-base font-semibold text-zinc-900 md:text-lg">
              {s.title}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-zinc-600">{s.description}</p>
          </div>
        </Reveal>
      ))}
    </ol>
  );
}

export function StatStrip({ stats }: { stats: readonly ProductStat[] }) {
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-200 md:grid-cols-4">
      {stats.map((s) => (
        <div key={s.label} className="bg-white p-5 md:p-6">
          <dt className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
            {s.label}
          </dt>
          <dd className="mt-2 font-heading text-2xl font-semibold tracking-tight text-zinc-900 md:text-3xl">
            {s.value}
          </dd>
          {s.hint ? <dd className="mt-1 text-xs text-zinc-500">{s.hint}</dd> : null}
        </div>
      ))}
    </dl>
  );
}
