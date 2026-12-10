import { ArrowRight, ChevronDown } from 'lucide-react';
import type React from 'react';
import { useState } from 'react';
import { LandingCtaButton } from '../LandingCtaButton';
import { type LandingMarketingTab, pathForMarketingTab } from '../marketingRoutes';
import { landingTheme } from '../theme/landingTheme';
import { type ProductNavigate, SectionHeading } from './ProductPageParts';
import type { ProductFaq } from './productContent';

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
