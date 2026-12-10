import { ChevronRight, Sparkles } from 'lucide-react';
import type React from 'react';
import { navigateTo, pathForTool, TOOLS, type ToolInfo, toolBySlug } from '../catalog';

type Props = {
  tool: ToolInfo;
  /** Controls (left on desktop). */
  form: React.ReactNode;
  /** Export bar + preview (right on desktop). */
  output: React.ReactNode;
};

function Link({
  href,
  children,
  className,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <a
      href={href}
      className={className}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        navigateTo(href);
      }}
    >
      {children}
    </a>
  );
}

export function ToolShell({ tool, form, output }: Props) {
  const related = tool.related.map((s) => toolBySlug(s)).filter((t): t is ToolInfo => !!t);
  return (
    <div className="w-full bg-zinc-50 text-zinc-900">
      <div className="mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-6 lg:px-8">
        <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-1 text-sm text-zinc-500">
          <Link href="/tools" className="hover:text-zinc-800">
            Free tools
          </Link>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden />
          <span className="text-zinc-700">{tool.name}</span>
        </nav>
        <header className="mb-6 max-w-3xl">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{tool.h1}</h1>
          <p className="mt-3 text-base text-zinc-600">{tool.intro}</p>
          <p className="mt-2 text-sm text-emerald-700">
            Free · no sign-up · runs in your browser, nothing is uploaded
          </p>
        </header>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
          <section aria-label="Settings" className="grid content-start gap-4">
            {form}
          </section>
          <section aria-label="Preview and download" className="min-w-0">
            {output}
          </section>
        </div>

        <section className="mt-12 grid gap-8 lg:grid-cols-2">
          <div>
            <h2 className="text-xl font-bold">How to use the {tool.name}</h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-zinc-700">
              {tool.howTo.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
            <div className="mt-6 rounded-xl border border-indigo-200 bg-indigo-50 p-4">
              <p className="flex items-center gap-2 font-semibold text-indigo-900">
                <Sparkles className="h-4 w-4" aria-hidden /> Do it with AI in KiwiTeach
              </p>
              <p className="mt-1 text-sm text-indigo-900/80">
                Sign up free to let the KiwiTeach assistant write questions from your syllabus, pick
                from a question bank, run online tests and check OMR sheets.
              </p>
              <a
                href="/signup"
                className="mt-3 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Try KiwiTeach free
              </a>
            </div>
          </div>
          <div>
            <h2 className="text-xl font-bold">Frequently asked questions</h2>
            <div className="mt-3 divide-y divide-zinc-200 rounded-xl border border-zinc-200 bg-white">
              {tool.faq.map(([q, a], i) => (
                <details key={i} className="group px-4 py-3" open={i === 0}>
                  <summary className="cursor-pointer list-none font-semibold text-zinc-900 marker:hidden">
                    {q}
                  </summary>
                  <p className="mt-2 text-sm text-zinc-700">{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="mt-12">
          <h2 className="text-xl font-bold">More free teacher tools</h2>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {related.map((r) => (
              <Link
                key={r.slug}
                href={pathForTool(r.slug)}
                className="rounded-xl border border-zinc-200 bg-white p-4 hover:border-indigo-300 hover:shadow-xs"
              >
                <span className="block font-semibold text-zinc-900">{r.name}</span>
                <span className="mt-1 block text-sm text-zinc-600">{r.short}</span>
              </Link>
            ))}
          </div>
          <p className="mt-4 text-sm">
            <Link href="/tools" className="font-semibold text-indigo-700 hover:underline">
              See all {TOOLS.length} free tools
            </Link>
          </p>
        </section>
      </div>
    </div>
  );
}

export { Link as ToolLink };
