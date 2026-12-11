import type { ReactNode } from 'react';

/** A settings card in the old modal's style: white, rounded, a small bold title. */
export function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid min-w-0 gap-3 rounded-xl border border-kiwi-border bg-kiwi-surface p-4 shadow-sm">
      <h3 className="font-semibold text-kiwi-text text-sm">{title}</h3>
      {children}
    </section>
  );
}

/** The heading over a settings section, as the old Skills and Memory panels had. */
export function SectionHead({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="font-semibold text-kiwi-text text-sm">{title}</h2>
        {subtitle && <p className="mt-0.5 text-[12px] text-kiwi-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** A grey note for something the new app cannot do yet. */
export function Unavailable({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-xl border border-kiwi-border border-dashed bg-kiwi-surface-muted p-4">
      <p className="font-semibold text-kiwi-text text-sm">{title}</p>
      <p className="mt-1 text-[12px] text-kiwi-muted leading-relaxed">{text}</p>
    </div>
  );
}
