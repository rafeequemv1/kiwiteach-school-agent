/**
 * /neet/syllabus: the official NEET (UG) syllabus (lib/neet-syllabus.ts), unit
 * by unit, with the NCERT chapters that teach each unit and how many past-paper
 * questions those chapters got (pyq-public.ts chapterIndex).
 */
import { NEET_SYLLABUS, SYLLABUS_SOURCE, type SyllabusUnit } from './neet-syllabus';
import { type ChapterYear, chapterList } from './pyq-chapter-page';
import { escapeHtml } from './pyq-page';
import { NEET_SUBJECTS, ORIGIN, pageShell } from './pyq-subject-page';

const fmt = (x: number) => (Math.round(x * 10) / 10).toFixed(1);

export function syllabusPage(opts: { index: ChapterYear[] }): string {
  const chapters = new Map(chapterList(opts.index).map((c) => [`${c.subject}/${c.slug}`, c]));
  const papers = new Set(opts.index.map((r) => `${r.year}/${r.session ?? 'main'}`)).size || 1;
  const years = [...new Set(opts.index.map((r) => r.year))].sort((a, b) => a - b);
  const y0 = years[0] ?? 0;
  const y1 = years[years.length - 1] ?? 0;
  const S = SYLLABUS_SOURCE;
  const unitCount = NEET_SYLLABUS.reduce((n, s) => n + s.units.length, 0);
  const counts = NEET_SYLLABUS.map((s) => `${s.name} ${s.units.length}`).join(', ');
  const asked = (u: SyllabusUnit) =>
    u.chapters.reduce((n, k) => n + (chapters.get(k)?.total ?? 0), 0);

  const ranked = NEET_SYLLABUS.flatMap((s) => s.units.map((u) => ({ s, u, n: asked(u) })))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n)
    .slice(0, 5);

  const url = `${ORIGIN}/neet/syllabus`;
  const pageTitle = `NEET syllabus ${S.year} (and 2027): all ${unitCount} units with chapter weightage | KiwiTeach`;
  const description = `The official NEET (UG) ${S.year} syllabus from NMC: ${counts} units, the NCERT chapters for each, and how many questions every unit got in NEET ${y0}–${y1}. No 2027 syllabus yet (checked ${S.checked}).`;
  const crumbs = [
    { name: 'Home', item: `${ORIGIN}/` },
    { name: 'NEET', item: `${ORIGIN}/neet` },
    { name: 'Syllabus', item: url },
  ];
  const ld = [
    {
      '@type': 'WebPage',
      '@id': `${url}#webpage`,
      url,
      name: pageTitle,
      description,
      inLanguage: 'en-IN',
      isPartOf: { '@id': `${ORIGIN}/#website` },
      publisher: { '@id': `${ORIGIN}/#organization` },
      citation: S.ntaPdf,
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: crumbs.map((c, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: c.name,
        item: c.item,
      })),
    },
  ];

  const chapterCell = (u: SyllabusUnit) =>
    u.chapters.length
      ? u.chapters
          .map((k) => {
            const c = chapters.get(k);
            return c
              ? `<a href="/neet/pyq/${k}">${escapeHtml(c.name)}</a> <span class="n">(Class ${c.cls})</span>`
              : '';
          })
          .filter(Boolean)
          .join('<br>')
      : `<span class="n">${escapeHtml(u.note ?? '')}</span>`;

  const sections = NEET_SYLLABUS.map((s) => {
    const total = s.units.reduce((n, u) => n + asked(u), 0);
    const rows = s.units
      .map((u) => {
        const group = s.groups?.find((g) => g.from === u.unit);
        const n = asked(u);
        return `${group ? `<tr class="grp"><th colspan="4">${escapeHtml(group.name)}</th></tr>` : ''}<tr><td><strong>Unit ${u.unit}: ${escapeHtml(u.title)}</strong><br><span class="n">${escapeHtml(u.topics)}</span></td><td>${chapterCell(u)}</td><td>${n || '–'}</td><td>${n ? fmt(n / papers) : '–'}</td></tr>`;
      })
      .join('');
    return `<h2 id="${s.key}">${s.name}: ${s.units.length} units</h2>
<p>${total} ${s.name} questions in NEET ${y0}–${y1}, about ${fmt(total / papers)} a paper.${s.key === 'biology' ? ' Biology is split into <a href="/neet/pyq/botany">Botany</a> and <a href="/neet/pyq/zoology">Zoology</a> in the paper.' : ''}</p>
<div class="scroll"><table class="chap syl"><thead><tr><th>Unit and topics</th><th>NCERT chapters</th><th>Questions ${y0}–${y1}</th><th>Per paper</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }).join('\n');

  const main = `<h1>NEET syllabus ${S.year}: all ${unitCount} units, with the chapters and questions for each</h1>
<div class="box"><p><strong>The NEET (UG) ${S.year} syllabus</strong> was finalised by the National Medical Commission's Under Graduate Medical Education Board (Public Notice ${escapeHtml(S.nmcNotice)}, ${S.nmcDate}). On ${S.ntaDate} NTA said it will set NEET (UG) ${S.year} strictly from this syllabus. It has ${unitCount} units: ${counts}. <strong>No NEET 2027 syllabus has been published yet</strong> (last checked ${S.checked}); until NMC notifies one, this is the syllabus to prepare from.</p></div>
<p class="label">Jump to</p>
<div class="row">${NEET_SYLLABUS.map((s) => `<a class="chip" href="#${s.key}">${s.name}</a>`).join('')}<a class="chip" href="#sources">Official sources</a><a class="chip" href="/neet/chapter-weightage">Chapter weightage</a><a class="chip" href="/neet/exam-pattern">Exam pattern</a><a class="chip" href="/neet/eligibility">Eligibility</a><a class="chip" href="/neet/exam-day">Exam day</a></div>
<h2>Units asked most, NEET ${y0}–${y1}</h2>
<table class="chap"><thead><tr><th>Unit</th><th>Subject</th><th>Questions</th><th>Per paper</th></tr></thead><tbody>${ranked
    .map(
      ({ s, u, n }) =>
        `<tr><td><a href="#${s.key}">Unit ${u.unit}: ${escapeHtml(u.title)}</a></td><td>${s.name}</td><td>${n}</td><td>${fmt(n / papers)}</td></tr>`,
    )
    .join('')}</tbody></table>
<p class="n">Counted from all ${papers} NEET papers ${y0}–${y1}; each question is tagged to one NCERT chapter. Questions from chapters no longer in the syllabus are not counted: see <a href="/neet/chapter-weightage#removed">removed chapters</a>.</p>
${sections}
<h2 id="sources">Official sources</h2>
<ul>
<li>NMC (UGMEB) Public Notice ${escapeHtml(S.nmcNotice)}, ${S.nmcDate}: syllabus for NEET (UG) ${S.year}, on <a href="${S.nmcSite}" rel="nofollow">nmc.org.in</a>.</li>
<li>NTA Public Notice, ${S.ntaDate}, with the full syllabus attached: <a href="${S.ntaPdf}" rel="nofollow">official PDF</a>. More on <a href="${S.ntaSite}" rel="nofollow">neet.nta.nic.in</a>.</li>
</ul>
<p class="n">Unit numbers and titles are as printed in the notice; the topic lists are shortened, so read the official PDF for every detail. Last checked ${S.checked}.</p>
<h2>Questions</h2>
<h3>Is the NEET syllabus the same as NCERT?</h3>
<p>The NMC syllabus is written as units, not book chapters, but every unit is taught in the NCERT Class 11 and 12 books. The tables above show which NCERT chapters cover each unit. Unit 20 of Physics and Unit 20 of Chemistry cover lab work.</p>
<h3>Has the NEET 2027 syllabus been released?</h3>
<p>Not yet (checked ${S.checked}). The ${S.year} syllabus was notified on ${S.nmcDate}. We will update this page when NMC publishes the 2027 syllabus.</p>
<h3>Which units carry the most questions?</h3>
<p>Over NEET ${y0}–${y1}: ${ranked
    .slice(0, 3)
    .map(({ s, u, n }) => `${escapeHtml(u.title)} (${s.name}, ${n} questions)`)
    .join(
      ', ',
    )}. See the <a href="/neet/chapter-weightage">chapter-wise weightage</a> for every chapter.</p>
<p style="margin-top:24px"><a class="cta" href="/neet/pyq">Practise with NEET past papers as timed tests →</a></p>
<style>.box{background:#f4f4f5;border-radius:12px;padding:4px 16px;margin:8px 0 12px}.n{color:#71717a;font-size:.86rem}.scroll{overflow-x:auto}.syl td{vertical-align:top}.syl td:nth-child(3),.syl td:nth-child(4){text-align:right;white-space:nowrap}.grp th{text-align:left !important;background:#f4f4f5;text-transform:uppercase;font-size:.75rem;letter-spacing:.08em;color:#52525b}</style>
`;
  return pageShell({
    title: pageTitle,
    description,
    url,
    crumbs,
    ld,
    nav: NEET_SUBJECTS,
    main,
    alternates: { en: url, hi: `${ORIGIN}/hi/neet/syllabus` },
  });
}
