import type { ReactNode } from 'react';

/** A settings section. */
export function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid min-w-0 gap-3 rounded-2xl border border-kiwi-border bg-kiwi-surface p-4 sm:p-5">
      <h2 className="font-semibold">{title}</h2>
      {children}
    </section>
  );
}
