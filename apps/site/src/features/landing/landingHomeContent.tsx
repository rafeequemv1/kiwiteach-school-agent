import { LANDING_HOME_HERO_ALTS, LANDING_HOME_HERO_SLIDES } from './theme';

export const HERO_SCENES = LANDING_HOME_HERO_SLIDES.map((src, i) => ({
  src,
  alt: LANDING_HOME_HERO_ALTS[i],
}));

export const INK = '#063F40';
export const TEAL = '#007A73';
export const LIME = '#C4EB68';
export const PAPER = '#F7F8F5';
export const NAVY = '#092F32';

export const DEMO_CARDS = [
  {
    key: 'paper',
    num: '01 / CREATE',
    title: 'Create exactly what your class needs.',
    body: 'From a quick classroom request to an editable, ready-to-use question paper.',
    modalTitle: 'From one request to a finished paper.',
    prompt: "Create a 10-minute NEET practice set for Batch B2. Use today's topics.",
    result: 'Question paper ready',
    lines: ['accent', 'full', 'full', 'short', 'full'] as const,
  },
  {
    key: 'insight',
    num: '02 / UNDERSTAND',
    title: 'Ask your institution anything.',
    body: 'Turn teaching and assessment data into answers a principal can act on.',
    modalTitle: 'Ask your institution anything.',
    prompt: 'Compare the performance of Division A and Division C across the last three tests.',
    result: 'Performance comparison ready',
    lines: ['full', 'accent', 'full', 'short'] as const,
  },
  {
    key: 'adapt',
    num: '03 / ADAPT',
    title: 'Make content fit the learner.',
    body: 'Use class performance and topic context to create targeted practice.',
    modalTitle: 'Make content fit the learner.',
    prompt: 'Create 5 easier questions for students below 40% in this topic.',
    result: 'Targeted practice ready',
    lines: ['short', 'full', 'accent'] as const,
  },
  {
    key: 'plan',
    num: '04 / ACT',
    title: 'Turn context into the next move.',
    body: 'Schedule, assess, revise and follow up without jumping between disconnected tools.',
    modalTitle: 'Turn context into the next move.',
    prompt: 'Schedule a revision test for topics where Batch B2 scored below 60%.',
    result: 'Revision plan ready',
    lines: ['full', 'accent', 'short'] as const,
  },
] as const;

export type DemoCard = (typeof DEMO_CARDS)[number];

export const ORBIT_NODES = [
  { label: 'NEET', className: 'left-[calc(50%-1.6rem)] top-4' },
  { label: 'IIT JEE', className: 'right-2 top-[28%] sm:right-4' },
  { label: 'IISER', className: 'right-12 bottom-8 sm:right-16' },
  { label: 'KEAM', className: 'left-8 bottom-10 sm:left-12' },
  { label: 'CBSE', className: 'left-2 top-[30%] sm:left-4' },
  { label: 'School-specific', className: 'bottom-2 left-[calc(50%-4.4rem)]' },
] as const;

export const CONTEXTS = [
  {
    title: 'Competitive exams',
    body: 'Exam style, difficulty, distribution and question conventions.',
  },
  {
    title: 'Board examinations',
    body: 'Descriptive formats, chapter coverage and board-specific expectations.',
  },
  {
    title: 'State syllabuses',
    body: 'Local curriculum and institution-specific teaching context.',
  },
  {
    title: 'Your own context',
    body: 'Classes, batches, students, assessments and what has actually been taught.',
  },
] as const;

export const LAYERS = [
  {
    step: '01 / CONTEXT',
    title: 'What it knows.',
    body: 'Exam · syllabus · class · batch · student · teaching history · assessments.',
    tone: 'white' as const,
  },
  {
    step: '02 / INTELLIGENCE',
    title: 'What it understands.',
    body: 'Coverage · difficulty · performance · patterns · relationships · priorities.',
    tone: 'mint' as const,
  },
  {
    step: '03 / ACTION',
    title: 'What it can do.',
    body: 'Questions · tests · lessons · reports · insights · plans · assignments.',
    tone: 'ink' as const,
  },
] as const;

export function PreviewSketch({ lines }: { lines: readonly string[] }) {
  return (
    <div className="pointer-events-none absolute -bottom-8 -right-5 hidden h-[125px] w-[210px] rotate-[-4deg] rounded-[15px] border border-[#d6e4de] bg-[#f3f8f5] p-3.5 shadow-[0_20px_35px_rgba(0,0,0,0.08)] sm:block">
      <div className="mb-3 h-2 w-16 rounded-full bg-[#063F40]/80" />
      {lines.map((line, i) => (
        <div
          key={`${line}-${i}`}
          className={`mb-2 h-1.5 rounded-full ${
            line === 'accent'
              ? 'w-24 bg-[#C4EB68]'
              : line === 'short'
                ? 'w-16 bg-[#c9d6d2]'
                : 'w-full bg-[#d5e0dc]'
          }`}
        />
      ))}
    </div>
  );
}

export function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
