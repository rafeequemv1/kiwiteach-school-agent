import { BROCHURE, IAT_CHECKED, IAT_PAPER_YEARS, IAT_SITE, NEXT_IAT } from '@kiwiteach/shared/iat';
import { BookOpen, Building2, CalendarDays, FileText } from 'lucide-react';
import { IISER_ANSWERS } from '../../seo/pageFaqs';

/**
 * The /iiser hub's guide: what the IAT is, the key facts box, the institutes
 * that admit through it and links to every IISER page. Facts come from
 * @kiwiteach/shared/iat (IAT 2026 brochure and iiseradmission.in).
 */
const B = BROCHURE;
const TOTAL = B.questionsPerSubject * B.subjects.length;

const FACTS = [
  {
    label: `IAT ${NEXT_IAT.year} date`,
    value: NEXT_IAT.examDate,
    hint: 'Announced on iiseradmission.in',
  },
  { label: 'Mode', value: 'Computer-based', hint: 'At centres across India' },
  {
    label: 'Questions',
    value: String(TOTAL),
    hint: `${B.questionsPerSubject} each: Bio, Chem, Maths, Phys`,
  },
  {
    label: 'Total marks',
    value: String(TOTAL * B.marks.correct),
    hint: `+${B.marks.correct} / −${Math.abs(B.marks.wrong)} / 0`,
  },
  { label: 'Duration', value: '3 hours', hint: `${B.durationMinutes} minutes` },
  { label: 'Language', value: B.languages.join(' and '), hint: `IAT ${B.year}` },
  {
    label: 'Seats',
    value: B.seats.toLocaleString('en-IN'),
    hint: `IISERs, ${B.year} (tentative)`,
  },
  {
    label: `IAT ${NEXT_IAT.year} brochure`,
    value: NEXT_IAT.brochureOut ? 'Out' : 'Not out yet',
    hint: `Checked ${IAT_CHECKED}`,
  },
];

const GUIDES = [
  {
    href: '/iiser/pyq',
    title: 'Previous year papers',
    text: `IAT ${IAT_PAPER_YEARS[0]}–${IAT_PAPER_YEARS[IAT_PAPER_YEARS.length - 1]}, 480 questions with solutions.`,
    icon: FileText,
  },
  {
    href: '/iiser/exam-pattern',
    title: 'Exam pattern',
    text: 'Questions, marks, marking scheme, duration and mode.',
    icon: CalendarDays,
  },
  {
    href: '/iiser/syllabus',
    title: 'Syllabus',
    text: 'Every chapter in the four subjects, with questions asked.',
    icon: BookOpen,
  },
  {
    href: '/iiser/pyq/mathematics',
    title: 'Chapter-wise PYQs',
    text: 'Every IAT question sorted by NCERT chapter, with answers.',
    icon: BookOpen,
  },
  {
    href: '/iiser/chapter-weightage',
    title: 'Chapter weightage',
    text: 'Questions per chapter in every IAT paper, 2017–2025.',
    icon: FileText,
  },
  {
    href: '/iiser/mock-test',
    title: 'Mock tests',
    text: '10 full mocks, 104 chapter tests and the real papers, free.',
    icon: CalendarDays,
  },
  {
    href: '/iiser/exam-date',
    title: 'Dates and admission',
    text: 'Exam date, registration, admit card, result and counselling.',
    icon: CalendarDays,
  },
  {
    href: '/iiser/cutoff',
    title: 'Cutoff and seats',
    text: 'Official 2026 closing ranks and seats for every IISER.',
    icon: FileText,
  },
  {
    href: '/iiser/institutes',
    title: 'The seven IISERs',
    text: 'Fees, seats, programmes and closing ranks for each.',
    icon: BookOpen,
  },
];

export function IiserHubFacts() {
  return (
    <section className="px-4 py-10 md:px-6 md:py-14">
      <div className="mx-auto max-w-5xl">
        <h2 className="font-heading text-2xl font-semibold tracking-tight text-foreground">
          What is the IAT exam?
        </h2>
        <p className="mt-3 text-base leading-relaxed text-zinc-700">
          {IISER_ANSWERS['/iiser']?.definition}
        </p>

        <h3 className="mt-8 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Key facts
        </h3>
        <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {FACTS.map((f) => (
            <div key={f.label} className="rounded-2xl border border-zinc-200 bg-white p-4">
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {f.label}
              </dt>
              <dd className="mt-1 font-heading text-lg font-semibold text-zinc-900">{f.value}</dd>
              <dd className="mt-0.5 text-xs text-muted-foreground">{f.hint}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-xs text-muted-foreground">
          The IAT {NEXT_IAT.year} brochure is not out yet, so the pattern, marks and seats above are
          from the official IAT {B.year} brochure (organised by {B.organiser}); the IAT{' '}
          {NEXT_IAT.year} date and mode are from{' '}
          <a href={NEXT_IAT.source} rel="nofollow" className="underline">
            iiseradmission.in
          </a>
          . Announcements are made only on{' '}
          <a href={IAT_SITE} rel="nofollow" className="underline">
            www.iiseradmission.in
          </a>
          .
        </p>

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          <div>
            <h2 className="flex items-center gap-2 font-heading text-xl font-semibold text-foreground">
              <Building2 className="size-5" aria-hidden />
              Institutes that admit through IAT
            </h2>
            <p className="mt-2 text-sm text-zinc-700">
              The seven IISERs: {B.institutes.map((i) => `IISER ${i}`).join(', ')}. Their programmes
              (IAT {B.year}):
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-zinc-700">
              {B.programmes.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="font-heading text-xl font-semibold text-foreground">
              Other institutes using the IAT rank
            </h2>
            <p className="mt-2 text-sm text-zinc-700">
              In {B.year} these programmes also used IAT; candidates apply to them separately as
              well:
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-zinc-700">
              {B.otherInstitutions.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </div>
        </div>

        <h2 className="mt-10 font-heading text-xl font-semibold text-foreground">IISER guides</h2>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          {GUIDES.map((g) => (
            <a
              key={g.href}
              href={g.href}
              className="flex flex-col rounded-2xl border border-zinc-200 bg-white p-4 no-underline transition-shadow hover:shadow-md"
            >
              <g.icon className="size-5 text-zinc-900" aria-hidden />
              <span className="mt-2 font-semibold text-zinc-900">{g.title}</span>
              <span className="mt-1 text-sm text-muted-foreground">{g.text}</span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
