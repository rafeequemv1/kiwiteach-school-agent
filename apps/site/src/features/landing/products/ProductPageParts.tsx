import { ArrowRight, Check, ChevronDown, ChevronRight } from 'lucide-react';
import { motion, type Variants } from 'motion/react';
import type React from 'react';
import { useState } from 'react';
import { LandingCtaButton, LandingKeywordLine } from '../LandingCtaButton';
import { type LandingMarketingTab, pathForMarketingTab } from '../marketingRoutes';
import { landingTheme } from '../theme/landingTheme';
import type { ProductFaq, ProductFeature, ProductStat, ProductStep } from './productContent';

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

/** Two-column checklist ("before / after" or "manual vs app") used for GEO-friendly comparisons. */
export function ComparisonTable({
  caption,
  leftTitle,
  rightTitle,
  rows,
  accent,
}: {
  caption: string;
  leftTitle: string;
  rightTitle: string;
  rows: ReadonlyArray<{ aspect: string; left: string; right: string }>;
  accent: string;
}) {
  return (
    <div className="mt-10 overflow-hidden rounded-2xl border border-zinc-200">
      <table className="w-full border-collapse text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="bg-zinc-50">
            <th
              scope="col"
              className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-zinc-500 md:px-5"
            >
              Aspect
            </th>
            <th
              scope="col"
              className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-zinc-500 md:px-5"
            >
              {leftTitle}
            </th>
            <th
              scope="col"
              className="px-4 py-3 text-xs font-semibold uppercase tracking-wider md:px-5"
              style={{ color: accent }}
            >
              {rightTitle}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.aspect} className="border-t border-zinc-200 align-top">
              <th scope="row" className="px-4 py-3.5 font-semibold text-zinc-900 md:px-5">
                {r.aspect}
              </th>
              <td className="px-4 py-3.5 text-zinc-600 md:px-5">{r.left}</td>
              <td className="px-4 py-3.5 font-medium text-zinc-900 md:px-5">{r.right}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** FAQ accordion: every answer stays in the DOM (hidden attr) so crawlers and LLMs read the full text. */
export function FaqSection({
  faqs,
  title = 'Frequently asked questions',
  id = 'faq',
}: {
  faqs: readonly ProductFaq[];
  title?: string;
  id?: string;
}) {
  const [open, setOpen] = useState<number>(0);
  return (
    <section aria-labelledby={`${id}-title`} className="mx-auto max-w-3xl">
      <SectionHeading eyebrow="FAQ" title={title} id={`${id}-title`} align="center" />
      <dl className="mt-10 divide-y divide-zinc-200 rounded-2xl border border-zinc-200 bg-white">
        {faqs.map((f, i) => {
          const isOpen = open === i;
          const panelId = `${id}-panel-${i}`;
          return (
            <div key={f.question} className="px-5 md:px-6">
              <dt>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setOpen(isOpen ? -1 : i)}
                  className="flex w-full items-start justify-between gap-4 py-4 text-left"
                >
                  <span className="font-heading text-base font-semibold text-zinc-900 md:text-[17px]">
                    {f.question}
                  </span>
                  <ChevronDown
                    className={`mt-1 h-4 w-4 shrink-0 text-zinc-500 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                    aria-hidden
                  />
                </button>
              </dt>
              <dd
                id={panelId}
                hidden={!isOpen}
                className="pb-5 text-sm leading-relaxed text-zinc-600 md:text-[15px]"
              >
                {f.answer}
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}

export function ProductCtaBand({
  title,
  description,
  primaryLabel,
  onPrimary,
  secondaryLabel,
  onSecondary,
  note,
}: {
  title: string;
  description: string;
  primaryLabel: string;
  onPrimary?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
  note?: string;
}) {
  return (
    <section
      className="relative overflow-hidden rounded-3xl px-6 py-12 text-white md:px-12 md:py-16"
      style={{ background: landingTheme.gradients.darkPanel }}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{ background: landingTheme.gradients.testPrepHeroWash }}
      />
      <div className="relative mx-auto max-w-3xl text-center">
        <h2 className="font-heading text-2xl font-semibold tracking-tight md:text-4xl">{title}</h2>
        <p className="mt-4 text-base leading-relaxed text-white/80 md:text-lg">{description}</p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <LandingCtaButton variant="white" onClick={onPrimary}>
            {primaryLabel}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </LandingCtaButton>
          {secondaryLabel ? (
            <LandingCtaButton variant="outlineLight" onClick={onSecondary}>
              {secondaryLabel}
            </LandingCtaButton>
          ) : null}
        </div>
        {note ? <p className="mt-5 text-xs text-white/60">{note}</p> : null}
      </div>
    </section>
  );
}

export function RelatedProducts({
  items,
  onNavigate,
}: {
  items: ReadonlyArray<{
    tab: LandingMarketingTab;
    name: string;
    description: string;
    logo: React.ReactNode;
  }>;
  onNavigate?: ProductNavigate;
}) {
  return (
    <section aria-labelledby="related-products-title" className="mx-auto max-w-7xl">
      <SectionHeading
        eyebrow="Also from KiwiTeach"
        title="One family of tools for the whole school"
        id="related-products-title"
      />
      <ul className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <li key={item.tab}>
            <a
              href={pathForMarketingTab(item.tab)}
              onClick={(e) => {
                if (!onNavigate) return;
                e.preventDefault();
                onNavigate(item.tab);
              }}
              className="group flex h-full items-start gap-4 rounded-2xl border border-zinc-200 bg-white p-5 no-underline transition-shadow hover:shadow-[0_10px_30px_rgba(20,32,70,0.08)]"
            >
              <span className="shrink-0">{item.logo}</span>
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 font-heading text-base font-semibold text-zinc-900">
                  {item.name}
                  <ArrowRight
                    className="h-4 w-4 text-zinc-400 transition-transform group-hover:translate-x-0.5"
                    aria-hidden
                  />
                </span>
                <span className="mt-1 block text-sm leading-relaxed text-zinc-600">
                  {item.description}
                </span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* Product logo marks — small inline SVGs so the pages need no image assets. */

/** KiwiScan: black rounded tile with a "T"-like scan mark and a purple dot (matches the app icon). */
export function KiwiScanLogoMark({ className = 'h-10 w-10' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} role="img" aria-label="KiwiScan logo">
      <rect x="2" y="2" width="44" height="44" rx="12" fill="#111114" />
      <path d="M13 15h22M24 15v19" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" />
      <circle cx="35" cy="13" r="4.2" fill="#8b5cf6" />
    </svg>
  );
}

/** KiwiTable: navy tile with a 3×3 grid and one teal "substituted" cell. */
export function KiwiTableLogoMark({ className = 'h-10 w-10' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} role="img" aria-label="KiwiTable logo">
      <rect x="2" y="2" width="44" height="44" rx="12" fill={landingTheme.colors.navy} />
      {[0, 1, 2].map((r) =>
        [0, 1, 2].map((c) => {
          const highlight = r === 1 && c === 2;
          return (
            <rect
              key={`${r}-${c}`}
              x={11 + c * 9.5}
              y={11 + r * 9.5}
              width="7.5"
              height="7.5"
              rx="2"
              fill={highlight ? landingTheme.colors.accent : 'rgba(255,255,255,0.85)'}
            />
          );
        }),
      )}
    </svg>
  );
}

/** KiwiTeach core platform mark used in RelatedProducts. */
export function KiwiTeachTileMark({ className = 'h-10 w-10' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} role="img" aria-label="KiwiTeach logo">
      <rect
        x="2"
        y="2"
        width="44"
        height="44"
        rx="12"
        fill="#ffffff"
        stroke="#e4e4e7"
        strokeWidth="2"
      />
      <path
        d="M14 14h20M24 14v20"
        stroke={landingTheme.colors.navy}
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <circle cx="34" cy="34" r="4" fill={landingTheme.colors.accentWarm} />
    </svg>
  );
}
