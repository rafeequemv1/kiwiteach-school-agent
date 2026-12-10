import catalog from './toolsCatalog.json';

export type ToolSlug =
  | 'question-paper-generator'
  | 'multiple-choice-quiz-maker'
  | 'rubric-generator'
  | 'report-card-comments-generator'
  | 'lesson-plan-generator'
  | 'math-worksheet-generator'
  | 'omr-sheet-generator'
  | 'hundred-chart'
  | 'multiplication-tables'
  | 'place-value-chart'
  | 'ten-frames'
  | 'bingo-card-generator'
  | 'classroom-timer'
  | 'word-search-maker'
  | 'crossword-maker'
  | 'certificate-maker'
  | 'name-tag-maker'
  | 'seating-chart-maker'
  | 'flashcard-maker';

export type ToolInfo = {
  slug: ToolSlug;
  name: string;
  short: string;
  title: string;
  description: string;
  keywords: string;
  h1: string;
  intro: string;
  howTo: string[];
  faq: Array<[string, string]>;
  related: ToolSlug[];
};

export const TOOLS_HUB = catalog.hub;
export const TOOLS = catalog.tools as unknown as ToolInfo[];
export const TOOLS_BASE = '/tools';

export function toolBySlug(slug: string | null | undefined): ToolInfo | null {
  return TOOLS.find((t) => t.slug === slug) || null;
}

export function pathForTool(slug?: ToolSlug | null): string {
  return slug ? `${TOOLS_BASE}/${slug}` : TOOLS_BASE;
}

/** `/tools` -> null (hub); `/tools/<known slug>` -> slug; anything else -> undefined (not a tools path). */
export function toolSlugFromPath(pathname: string): ToolSlug | null | undefined {
  const p = pathname.split('?')[0].split('#')[0].replace(/\/+$/, '') || '/';
  if (p === TOOLS_BASE) return null;
  if (!p.startsWith(`${TOOLS_BASE}/`)) return undefined;
  const slug = p.slice(TOOLS_BASE.length + 1);
  return toolBySlug(slug) ? (slug as ToolSlug) : undefined;
}

/** Client-side navigation that the marketing shell also hears (it listens to popstate). */
export function navigateTo(path: string): void {
  if (typeof window === 'undefined') return;
  if (window.location.pathname !== path) window.history.pushState(null, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
  window.scrollTo({ top: 0 });
}
