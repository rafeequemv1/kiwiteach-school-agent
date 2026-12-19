/**
 * /neet/cutoff: the official NEET (UG) qualifying cutoffs, year by year, from NTA's result
 * notices and press releases (neet-cutoffs.json). Only figures NTA published are shown; a year
 * NTA has not published for is left out rather than estimated.
 */
import data from './neet-cutoffs.json';
import { shell } from './neet-data-pages';
import { type GuideSource, sourceList } from './neet-guide-pages';
import { escapeHtml } from './pyq-page';
import { PATTERN } from './pyq-pattern-page';

export type CutoffRow = {
  category: string;
  percentile: string;
  score: string;
  qualified?: number;
};

export type CutoffYear = {
  year: number;
  /** "NEET (UG) 2025" or "NEET (UG) 2026 re-examination" */
  label: string;
  rows: CutoffRow[];
  registered?: number;
  appeared?: number;
  qualified?: number;
  source: GuideSource;
  note?: string;
};

export const CUTOFFS = data as { rule: string; ruleSource: string; years: CutoffYear[] };

const n = (x: number | undefined) => (x === undefined ? '' : x.toLocaleString('en-IN'));

export function cutoffPage(): string {
  const years = [...CUTOFFS.years].sort(
    (a, b) => b.year - a.year || a.label.localeCompare(b.label),
  );
  const latest = years[0];
  const ur = (y: CutoffYear) => y.rows.find((r) => /^UR/.test(r.category));
  const trend = years
    .map((y) => {
      const r = ur(y);
      return `<tr><td>${escapeHtml(y.label)}</td><td>${escapeHtml(r?.score ?? '–')}</td><td>${n(y.appeared) || '–'}</td><td>${n(y.qualified) || '–'}</td></tr>`;
    })
    .join('');
  const tables = years
    .map(
      (y) => `<h3 id="y${y.year}${/re-exam/i.test(y.label) ? 're' : ''}">${escapeHtml(y.label)}</h3>
<table class="chap"><thead><tr><th>Category</th><th>Qualifying percentile</th><th>Cutoff score (out of 720)</th>${y.rows.some((r) => r.qualified !== undefined) ? '<th>Candidates in this score band</th>' : ''}</tr></thead><tbody>${y.rows
        .map(
          (r) =>
            `<tr><td>${escapeHtml(r.category)}</td><td>${escapeHtml(r.percentile)}</td><td>${escapeHtml(r.score)}</td>${y.rows.some((x) => x.qualified !== undefined) ? `<td>${n(r.qualified)}</td>` : ''}</tr>`,
        )
        .join('')}</tbody></table>
<p class="n">${[y.registered ? `Registered ${n(y.registered)}` : '', y.appeared ? `appeared ${n(y.appeared)}` : '', y.qualified ? `qualified ${n(y.qualified)}` : ''].filter(Boolean).join(', ')}${y.registered || y.appeared || y.qualified ? '. ' : ''}Source: <a href="${y.source.href}" rel="nofollow">${escapeHtml(y.source.label)}</a>, ${escapeHtml(y.source.date)}.${y.note ? ` ${escapeHtml(y.note)}` : ''}</p>`,
    )
    .join('\n');
  const latestUr = latest ? ur(latest) : undefined;
  const main = `<h1>NEET cutoff: official qualifying percentile and marks by category, year by year</h1>
<div class="box"><p>The NEET (UG) cutoff is the lowest score that <strong>qualifies</strong> you for admission counselling. It is set by percentile, not marks: ${escapeHtml(CUTOFFS.rule)} The marks that match each percentile change every year with the paper.${latest && latestUr ? ` In <strong>${escapeHtml(latest.label)}</strong> the UR/EWS cutoff was <strong>${escapeHtml(latestUr.score)}</strong> out of 720.` : ''} Qualifying is not the same as getting a seat: the closing ranks for each college come from counselling (MCC and the states).</p></div>
<p class="n">The NEET (UG) 2027 cutoff will be known only with the 2027 result (NTA's usual schedule: June 2027). Checked ${escapeHtml(PATTERN.checked)}.</p>
<h2>UR/EWS cutoff by year</h2>
<table class="chap"><thead><tr><th>Exam</th><th>UR/EWS cutoff score</th><th>Appeared</th><th>Qualified</th></tr></thead><tbody>${trend}</tbody></table>
<h2>Cutoff by category</h2>
${tables}
<p class="n">"Candidates in this score band" counts everyone, of any category, whose score falls in that row's range, as NTA's tables give it; it is not the number qualified from that category.</p>
<h2>How to read the cutoff</h2>
<ul>
<li><strong>The score range</strong> runs from the top score in the band down to the cutoff: in 720–137, 137 is the cutoff.</li>
<li><strong>Percentile, not percentage.</strong> The 50th percentile means scoring at or above half of the candidates; NTA then reports the marks that correspond to it.</li>
<li><strong>Qualifying cutoff vs admission cutoff.</strong> This page is the qualifying cutoff for counselling. A seat in a particular college depends on your rank, category, quota and the seats in that round.</li>
<li><strong>Next step:</strong> see <a href="/neet/courses-after-neet">which courses use NEET and who counsels them</a>, and the <a href="/neet/result">result</a> page.</li>
</ul>
${sourceList(
  [
    {
      label: 'NTA, Information Bulletin NEET (UG)-2026 (qualifying percentiles)',
      href: CUTOFFS.ruleSource,
      date: 'February 2026',
    },
    ...years.map((y) => y.source),
  ].filter((s, i, a) => a.findIndex((x) => x.href === s.href) === i),
  PATTERN.checked,
)}`;
  return shell({
    path: '/neet/cutoff',
    crumb: 'Cutoff',
    title: `NEET cutoff ${latest?.year ?? ''}: official qualifying percentile and marks by category | KiwiTeach`,
    description: `Official NEET (UG) qualifying cutoffs from NTA: percentile and cutoff marks for UR/EWS, OBC, SC, ST and PwBD, ${years[years.length - 1]?.year ?? ''}–${latest?.year ?? ''}, with candidates qualified and the source for each year.`,
    main,
    faqs: [
      {
        q: 'What is the NEET qualifying cutoff?',
        a: `It is set by percentile: ${CUTOFFS.rule}`,
      },
      ...(latest && latestUr
        ? [
            {
              q: `What was the NEET ${latest.year} cutoff for general category?`,
              a: `${latestUr.score} out of 720 for UR/EWS (${latestUr.percentile} percentile) in ${latest.label}, as published by NTA.`,
            },
          ]
        : []),
      {
        q: 'What will the NEET 2027 cutoff be?',
        a: 'It will be known only when NTA declares the NEET (UG) 2027 result. The percentile rule stays the same unless NMC changes it; the marks depend on the paper.',
      },
    ],
  });
}
