/**
 * Which NCERT sections NEET has tested: every past-paper question's NCERT source,
 * counted by section (neet-ncert-sections.json, made by scripts/neet-ncert-sections.cjs).
 * Used by the chapter pages ("NCERT sections asked") and /neet/most-repeated-topics.
 */
import data from './neet-ncert-sections.json';
import { escapeHtml } from './pyq-page';

export type NcertSection = {
  /** "<subject>/<chapter slug>", as on /neet/pyq/<subject>/<chapter>. */
  chapter: string;
  cls: number;
  book: string;
  section: string;
  title: string;
  years: number[];
  questions: number;
};

export const NCERT_SECTIONS = data as NcertSection[];

export function sectionsOf(chapter: string): NcertSection[] {
  return NCERT_SECTIONS.filter((s) => s.chapter === chapter);
}

/** Sections asked in the most years, then with the most questions. */
export function mostRepeated(chapterPrefixes: string[], limit: number): NcertSection[] {
  return NCERT_SECTIONS.filter((s) => chapterPrefixes.some((p) => s.chapter.startsWith(p)))
    .sort(
      (a, b) =>
        b.years.length - a.years.length ||
        b.questions - a.questions ||
        a.chapter.localeCompare(b.chapter),
    )
    .slice(0, limit);
}

/** "2012–2026" or "2019" */
export const span = (years: number[]) =>
  years.length > 1 ? `${years[0]}–${years[years.length - 1]}` : String(years[0] ?? '');

/** The chapter page's table: each NCERT section of the chapter that NEET has asked. */
export function ncertSectionsTable(chapter: string, chapterName: string): string {
  const list = sectionsOf(chapter);
  if (list.length === 0) return '';
  const asked = list.reduce((n, s) => n + s.questions, 0);
  const best = [...list].sort(
    (a, b) => b.years.length - a.years.length || b.questions - a.questions,
  )[0];
  return `<h2 id="ncert">NCERT sections asked</h2>
<p>Each question above was traced to the NCERT section it tests. ${asked} of them map to ${list.length} sections of ${escapeHtml(chapterName)}${best ? `; the most repeated is <strong>Section ${best.section} ${escapeHtml(best.title)}</strong>, asked in ${best.years.length} ${best.years.length === 1 ? 'year' : 'different years'}` : ''}.</p>
<table class="chap"><thead><tr><th>NCERT section (Class ${list[0]?.cls} ${escapeHtml(list[0]?.book ?? '')})</th><th>Questions</th><th>Years asked</th></tr></thead><tbody>${list
    .map(
      (s) =>
        `<tr><td>${escapeHtml(s.section)} ${escapeHtml(s.title)}</td><td>${s.questions}</td><td>${s.years.length} <span style="color:#71717a;font-size:.85rem">(${s.years.join(', ')})</span></td></tr>`,
    )
    .join('')}</tbody></table>`;
}
