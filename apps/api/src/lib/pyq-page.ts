/**
 * The questions of a past paper as plain HTML, put into the year page's
 * pre-rendered fallback (routes/static.ts) so search engines and AI crawlers
 * read the paper without running the site's JavaScript. The site's app
 * replaces it as soon as it starts.
 *
 * Every question and its options are shown; the answer and explanation only
 * for the first questions, the same ones a signed-out visitor can attend.
 */

import { sourceCredit } from './source-credit';

/** The row shape lib/pyq-public.ts sends (legacyRow), as far as this page reads it. */
export type PaperRow = {
  question_text: string;
  options: string[];
  correct_index: number | null;
  explanation: string | null;
  subject_name: string | null;
  image_url: string | null;
  column_a: string[] | null;
  column_b: string[] | null;
  metadata: Record<string, unknown> | null;
};

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

const SYMBOLS: Record<string, string> = {
  times: '×',
  cdot: '·',
  div: '÷',
  pm: '±',
  mp: '∓',
  circ: '°',
  degree: '°',
  rightarrow: '→',
  to: '→',
  longrightarrow: '→',
  Rightarrow: '⇒',
  leftarrow: '←',
  rightleftharpoons: '⇌',
  leftrightarrow: '↔',
  uparrow: '↑',
  downarrow: '↓',
  le: '≤',
  leq: '≤',
  ge: '≥',
  geq: '≥',
  ne: '≠',
  neq: '≠',
  approx: '≈',
  sim: '~',
  propto: '∝',
  infty: '∞',
  partial: '∂',
  nabla: '∇',
  int: '∫',
  sum: 'Σ',
  prime: '′',
  alpha: 'α',
  beta: 'β',
  gamma: 'γ',
  delta: 'δ',
  epsilon: 'ε',
  varepsilon: 'ε',
  theta: 'θ',
  lambda: 'λ',
  mu: 'μ',
  nu: 'ν',
  pi: 'π',
  rho: 'ρ',
  sigma: 'σ',
  tau: 'τ',
  phi: 'φ',
  varphi: 'φ',
  chi: 'χ',
  psi: 'ψ',
  omega: 'ω',
  eta: 'η',
  kappa: 'κ',
  xi: 'ξ',
  Delta: 'Δ',
  Gamma: 'Γ',
  Theta: 'Θ',
  Lambda: 'Λ',
  Sigma: 'Σ',
  Phi: 'Φ',
  Psi: 'Ψ',
  Omega: 'Ω',
  angstrom: 'Å',
  AA: 'Å',
  hbar: 'ħ',
  ell: 'ℓ',
  perp: '⊥',
  parallel: '∥',
  angle: '∠',
  // The source writes the permittivity ε₀ as \in_0.
  in: 'ε',
};

/** Math and markdown as readable text: "$\mathrm{H_2O}$" → "H2O", "\frac{a}{b}" → "(a)/(b)". */
export function plainText(raw: string): string {
  let s = raw.replace(/\*\*|__/g, '');
  // Commands whose argument is just text.
  for (let i = 0; i < 4; i++) {
    s = s
      .replace(
        /\\(?:ce|mathrm|text|textbf|mathbf|mathit|operatorname|rm|bf|it|textit|mathsf|boldsymbol|overrightarrow|vec|overline|underline|hat|bar|dot)\s*\{([^{}]*)\}/g,
        '$1',
      )
      .replace(/\\d?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, '($1)/($2)')
      .replace(/\\sqrt\s*\{([^{}]*)\}/g, '√($1)')
      .replace(/\\x(?:right|left)arrow\s*(?:\[[^\]]*\])?\s*\{([^{}]*)\}/g, '→($1)')
      .replace(/\^\{([^{}]*)\}/g, '^$1')
      .replace(/_\{([^{}]*)\}/g, '$1');
  }
  s = s
    .replace(/\\(left|right|big|Big|bigg|Bigg)\b\s*/g, '')
    .replace(/\\[,;:! ]|\\quad|\\qquad/g, ' ')
    .replace(/\\%/g, '%')
    .replace(
      /\\([A-Za-z]+)/g,
      (m, name: string) => SYMBOLS[name] ?? (name.length > 1 ? `${name} ` : m),
    )
    .replace(/_(\w)/g, '$1')
    .replace(/[{}$]/g, '')
    .replace(/[ \t]+/g, ' ');
  return s.trim();
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const text = (raw: string | null | undefined) => escapeHtml(plainText(raw ?? ''));

/** A list item with its label, unless the item already starts with one ("A. ...", "(I) ..."). */
function labelled(label: string, raw: string): string {
  return /^\(?[A-Za-z0-9]{1,4}[.)]\s/.test(raw.trim()) ? text(raw) : `${label}. ${text(raw)}`;
}

/** Paragraphs of a multi-line text, each as plain text. */
function paragraphs(raw: string): string {
  return raw
    .split(/\n\s*\n/)
    .map((p) => text(p).replace(/\n/g, '<br>'))
    .filter(Boolean)
    .map((p) => `<p>${p}</p>`)
    .join('');
}

function formatDate(raw: unknown): string | null {
  if (typeof raw !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
  return new Date(`${raw}T00:00:00Z`).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/**
 * The paper section for a past-paper year page (/neet/pyq/<year>, /iiser/pyq/<year>).
 * `withAnswers` questions (counted from the start of each paper) show their
 * answer and explanation.
 */
export type PaperExam = { name: string; path: string };
export const NEET_PAPER: PaperExam = { name: 'NEET', path: '/neet/pyq' };
export const IISER_PAPER: PaperExam = { name: 'IISER IAT', path: '/iiser/pyq' };

export function paperSection(
  year: number,
  rows: PaperRow[],
  withAnswers: number,
  exam: PaperExam = NEET_PAPER,
): string {
  if (rows.length === 0) return '';
  const papers = new Map<string, PaperRow[]>();
  for (const r of rows) {
    const key = `${r.metadata?.paper_part ?? ''}|${r.metadata?.exam_date ?? ''}`;
    papers.set(key, [...(papers.get(key) ?? []), r]);
  }
  const subjectsOf = (list: PaperRow[]) => {
    const bySubject = new Map<string, PaperRow[]>();
    for (const r of list) {
      const s = (r.subject_name ?? 'Questions').trim();
      const name = s.charAt(0).toUpperCase() + s.slice(1);
      bySubject.set(name, [...(bySubject.get(name) ?? []), r]);
    }
    return bySubject;
  };

  const parts: string[] = [];
  parts.push(`<section id="paper-questions">`);
  if (exam.path === NEET_PAPER.path) {
    parts.push(
      `<p><a href="${exam.path}/${year}/analysis">NEET ${year} paper analysis: difficulty, chapters, Class 11 vs 12 →</a></p>`,
    );
  }
  parts.push(`<h2>${exam.name} ${year} question paper with answers</h2>`);
  const counts = [...subjectsOf(rows)].map(([s, list]) => `${s} ${list.length}`).join(', ');
  parts.push(
    `<p>All ${rows.length} questions of the ${exam.name} ${year} paper${papers.size > 1 ? 's' : ''} (${escapeHtml(counts)}). ` +
      `The first ${withAnswers} questions show the answer and explanation; ` +
      `<a href="${exam.path}/${year}">start the test</a> and sign in to attend every question and see every answer.</p>`,
  );

  // Each subject also has its own page (lib/pyq-subject-page.ts); Botany and Zoology share Biology's.
  const slugs = [
    ...new Set(
      rows.map((r) => {
        const s = (r.subject_name ?? '').trim().toLowerCase();
        return s === 'botany' || s === 'zoology' ? 'biology' : s;
      }),
    ),
  ].filter((s) => /^[a-z]+$/.test(s));
  if (slugs.length > 1) {
    parts.push(
      `<p>By subject: ${slugs
        .map(
          (s) =>
            `<a href="${exam.path}/${year}/${s}">${exam.name} ${year} ${s.charAt(0).toUpperCase() + s.slice(1)} questions</a>`,
        )
        .join(' · ')}</p>`,
    );
  }

  for (const [, list] of papers) {
    const meta = list[0]?.metadata ?? {};
    const date = formatDate(meta.exam_date);
    if (papers.size > 1) {
      const note = typeof meta.paper_note === 'string' ? ` (${escapeHtml(meta.paper_note)})` : '';
      parts.push(`<h3>${exam.name} ${year} paper${date ? ` held on ${date}` : ''}${note}</h3>`);
    } else if (date) {
      parts.push(`<p>${exam.name} ${year} was held on ${date}.</p>`);
    }
    let index = 0;
    for (const [subject, qs] of subjectsOf(list)) {
      parts.push(`<h3>${escapeHtml(subject)}</h3><ol>`);
      for (const q of qs) {
        const n = q.metadata?.source_question_number ?? index + 1;
        const item: string[] = [`<li value="${escapeHtml(String(n))}">`];
        item.push(paragraphs(q.question_text));
        if (q.image_url) {
          item.push(
            `<img src="${escapeHtml(q.image_url)}" alt="Figure for ${exam.name} ${year} question ${escapeHtml(String(n))}" loading="lazy">`,
          );
        }
        if (q.column_a?.length && q.column_b?.length) {
          item.push(
            `<p>List I: ${q.column_a.map((x, i) => labelled(LETTERS[i] ?? '', x)).join('; ')}</p>`,
            `<p>List II: ${q.column_b.map((x, i) => labelled(String(i + 1), x)).join('; ')}</p>`,
          );
        }
        item.push(
          `<ol type="A">${q.options.map((o) => `<li>${text(o) || 'See the figure'}</li>`).join('')}</ol>`,
        );
        if (
          index < withAnswers &&
          q.correct_index !== null &&
          q.options[q.correct_index] !== undefined
        ) {
          item.push(
            `<p><strong>Answer:</strong> (${LETTERS[q.correct_index]}) ${text(q.options[q.correct_index])}</p>`,
          );
          if (q.explanation)
            item.push(`<div><strong>Explanation:</strong>${paragraphs(q.explanation)}</div>`);
        }
        item.push('</li>');
        parts.push(item.join(''));
        index++;
      }
      parts.push('</ol>');
    }
  }
  parts.push(sourceCredit(exam.path === IISER_PAPER.path ? 'iiser-iat' : 'neet', year));
  parts.push('</section>');
  return parts.join('\n');
}
