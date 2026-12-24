/**
 * The frame of the Worker's IISER guide pages (/iiser/exam-pattern,
 * /iiser/syllabus): breadcrumb, structured data with the page's FAQ, the
 * official-source note, links between the IISER pages, and the site shell.
 */
import { BROCHURE, IAT_CHECKED, IAT_SITE, NEXT_IAT } from '@kiwiteach/shared/iat';
import { escapeHtml } from './pyq-page';
import { IISER_SUBJECTS, ORIGIN, pageShell } from './pyq-subject-page';

export type Faq = { q: string; a: string };

/** Every IISER page, for the links at the foot of each one. */
export const IISER_LINKS = [
  { href: '/iiser', label: 'IISER hub' },
  { href: '/iiser/pyq', label: 'Past papers 2017–2025' },
  { href: '/iiser/exam-pattern', label: 'Exam pattern' },
  { href: '/iiser/syllabus', label: 'Syllabus' },
  { href: '/iiser/chapter-weightage', label: 'Chapter weightage' },
  { href: '/iiser/pyq/biology', label: 'Chapter-wise PYQs' },
  { href: '/iiser/mock-test', label: 'Mock tests' },
  { href: '/iiser/mock-test/chapter-wise', label: 'Chapter-wise tests' },
  { href: '/iiser/mock-test/book', label: 'Mock test book' },
  { href: '/iiser/exam-date', label: 'Exam date' },
  { href: '/iiser/registration', label: 'Registration' },
  { href: '/iiser/admit-card', label: 'Admit card' },
  { href: '/iiser/answer-key', label: 'Answer key' },
  { href: '/iiser/result', label: 'Result' },
  { href: '/iiser/counselling', label: 'Counselling' },
  { href: '/iiser/seats', label: 'Seats' },
  { href: '/iiser/cutoff', label: 'Cutoff' },
  { href: '/iiser/institutes', label: 'The seven IISERs' },
];

/** The official-source paragraph every IISER page ends with. */
export function officialSource(): string {
  return `<p>IISER Joint Admissions Committee, <a href="${BROCHURE.url}" rel="nofollow">${escapeHtml(BROCHURE.title)}</a> (${BROCHURE.published}, organised by ${BROCHURE.organiser}); the file has since been taken off the admissions site, and a <a href="${BROCHURE.archived}" rel="nofollow">copy of it is kept by the Internet Archive</a>. IAT ${NEXT_IAT.year}: <a href="${NEXT_IAT.source}" rel="nofollow">iiseradmission.in/iat</a>. All announcements are made only on <a href="${IAT_SITE}" rel="nofollow">www.iiseradmission.in</a>. Last checked ${IAT_CHECKED}.</p>`;
}

/** Where IAT 2027 stands, in one sentence. */
export function nextIatNote(): string {
  const N = NEXT_IAT;
  return N.brochureOut
    ? `The IAT ${N.year} brochure is out on iiseradmission.in.`
    : `The IAT ${N.year} brochure is not out yet (checked ${IAT_CHECKED}): the admissions site says IAT ${N.year} will be a ${N.mode} on ${N.examDate} with ${N.questions} questions in ${N.subjects.join(', ')}, and that the updated pattern and syllabus will be released soon.`;
}

export function iiserShell(opts: {
  path: string;
  crumb: string;
  title: string;
  description: string;
  body: string;
  faqs: Faq[];
}): string {
  const url = `${ORIGIN}${opts.path}`;
  const crumbs = [
    { name: 'Home', item: `${ORIGIN}/` },
    { name: 'IISER', item: `${ORIGIN}/iiser` },
    { name: opts.crumb, item: url },
  ];
  const ld = [
    {
      '@type': 'WebPage',
      '@id': `${url}#webpage`,
      url,
      name: opts.title,
      description: opts.description,
      inLanguage: 'en-IN',
      isPartOf: { '@id': `${ORIGIN}/#website` },
      publisher: { '@id': `${ORIGIN}/#organization` },
      citation: BROCHURE.url,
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
    {
      '@type': 'FAQPage',
      '@id': `${url}#faq`,
      mainEntity: opts.faqs.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a },
      })),
    },
  ];
  const faqs = opts.faqs
    .map((f) => `<h3>${escapeHtml(f.q)}</h3>\n<p>${escapeHtml(f.a)}</p>`)
    .join('\n');
  const links = IISER_LINKS.filter((l) => l.href !== opts.path)
    .map((l) => `<a class="chip" href="${l.href}">${escapeHtml(l.label)}</a>`)
    .join('');
  const main = `${opts.body}
<h2>Questions</h2>
${faqs}
<h2>Official source</h2>
${officialSource()}
<p class="row">${links}</p>
<p style="margin-top:24px"><a class="cta" href="/iiser/pyq">Try a real IAT paper as a timed test →</a></p>
<style>.box{background:#f4f4f5;border-radius:12px;padding:4px 16px;margin:8px 0 12px}.n{color:#71717a;font-size:.86rem}.scroll{overflow-x:auto}.chap td.r,.chap th.r{text-align:right}</style>
`;
  return pageShell({
    title: opts.title,
    description: opts.description,
    url,
    crumbs,
    ld,
    nav: IISER_SUBJECTS,
    main,
  });
}
