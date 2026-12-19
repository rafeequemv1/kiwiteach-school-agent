import { ArrowRight } from 'lucide-react';
import { INK, TEAL } from './landingHomeContent';

const EXAMS = [
  {
    href: '/neet',
    label: 'NEET',
    title: 'NEET exam prep',
    text: 'Every NEET paper from 2012 to 2026 as a free timed test, with answers and explanations, chapter-wise questions, weightage, syllabus, cutoffs and exam dates.',
    links: [
      { href: '/neet/pyq', label: 'Past papers' },
      { href: '/neet/chapter-weightage', label: 'Chapter weightage' },
      { href: '/neet/syllabus', label: 'Syllabus' },
      { href: '/neet/cutoff', label: 'Cutoff' },
    ],
  },
  {
    href: '/iiser',
    label: 'IISER IAT',
    title: 'IISER Aptitude Test prep',
    text: 'Every IAT paper from 2017 to 2025 as a free timed test, chapter-wise questions, the official pattern and syllabus, closing ranks and the seven IISERs.',
    links: [
      { href: '/iiser/pyq', label: 'Past papers' },
      { href: '/iiser/mock-test', label: 'Mock tests' },
      { href: '/iiser/cutoff', label: 'Cutoff' },
      { href: '/iiser/institutes', label: 'The seven IISERs' },
    ],
  },
];

/** The exam-prep hubs, as a main section of the homepage right under the hero. */
export function LandingHomeExamPrep() {
  return (
    <section
      id="exam-prep"
      aria-labelledby="exam-prep-heading"
      className="scroll-mt-24 border-y border-[#d8e2df] bg-white px-4 py-14 sm:px-6 md:py-18"
    >
      <div className="mx-auto max-w-[1240px]">
        <div className="max-w-3xl">
          <div
            className="text-[11px] font-extrabold uppercase tracking-[0.14em]"
            style={{ color: TEAL }}
          >
            For students
          </div>
          <h2
            id="exam-prep-heading"
            className="mt-3 text-[clamp(1.9rem,4.5vw,3rem)] font-bold leading-[1.02] tracking-[-0.05em]"
            style={{ color: INK }}
          >
            Preparing for NEET or IISER? Start with the real papers.
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-[#596966]">
            Free past papers as timed tests, with an answer and explanation for every question.
            Built by IISER alumni; exam facts only from official sources.
          </p>
        </div>
        <div className="mt-9 grid gap-5 md:grid-cols-2">
          {EXAMS.map((e) => (
            <article
              key={e.href}
              className="flex flex-col rounded-[24px] border border-[#d8e2df] bg-[#fbfcfa] p-6 md:p-8"
            >
              <span className="w-fit rounded-full bg-[#063F40] px-3 py-1 text-xs font-bold uppercase tracking-wider text-white">
                {e.label}
              </span>
              <h3 className="mt-4 text-2xl font-bold tracking-[-0.03em]" style={{ color: INK }}>
                <a href={e.href} className="no-underline hover:underline">
                  {e.title}
                </a>
              </h3>
              <p className="mt-3 leading-relaxed text-[#596966]">{e.text}</p>
              <ul className="mt-5 flex flex-wrap gap-2">
                {e.links.map((l) => (
                  <li key={l.href}>
                    <a
                      href={l.href}
                      className="inline-block rounded-full border border-[#cbd9d5] bg-white px-3.5 py-1.5 text-sm font-semibold text-[#063F40] no-underline hover:border-[#007A73]"
                    >
                      {l.label}
                    </a>
                  </li>
                ))}
              </ul>
              <a
                href={e.href}
                className="mt-6 inline-flex w-fit items-center gap-2 rounded-full px-6 py-3 font-semibold text-white no-underline"
                style={{ backgroundColor: INK }}
              >
                Open the {e.label} hub
                <ArrowRight className="size-4" aria-hidden />
              </a>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
