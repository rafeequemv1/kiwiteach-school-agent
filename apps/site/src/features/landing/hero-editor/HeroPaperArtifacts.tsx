import { BookmarkPlus, ExternalLink, Printer, SlidersHorizontal } from 'lucide-react';
import type { ReactNode } from 'react';
import { delay } from './heroBits';

/**
 * The Paper and Written tabs as the app draws them (ai-chat/made/mcq-paper.tsx,
 * class-tests/print): a toolbar, then A4 sheets on a grey desk.
 */

const TOOL =
  'inline-flex h-7 shrink-0 items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 text-[11px] font-medium text-zinc-700';

interface Mcq {
  text: string;
  options: [string, string, string, string];
  answer: 1 | 2 | 3 | 4;
}

/** NEET-style questions with checked answers (g = 10 m/s²). */
const MCQS: Mcq[] = [
  {
    text: 'A body of mass 2 kg moving at 4 m/s is brought to rest in 0.5 s. The average retarding force on it is',
    options: ['4 N', '8 N', '16 N', '32 N'],
    answer: 3,
  },
  {
    text: 'A lift of mass 1000 kg accelerates upwards at 2 m/s². The tension in its cable is',
    options: ['8000 N', '10000 N', '12000 N', '2000 N'],
    answer: 3,
  },
  {
    text: 'The coefficient of static friction between a block and an inclined plane is 0.75. The block just begins to slide when the angle of the incline is',
    options: ['30°', '37°', '45°', '53°'],
    answer: 2,
  },
  {
    text: 'A bullet of mass 10 g leaves a gun of mass 4 kg at 400 m/s. The recoil speed of the gun is',
    options: ['0.1 m/s', '1 m/s', '1.5 m/s', '4 m/s'],
    answer: 2,
  },
  {
    text: 'Blocks of 3 kg and 2 kg in contact on a smooth floor are pushed by a 10 N force applied to the 3 kg block. The contact force between them is',
    options: ['4 N', '6 N', '10 N', '2 N'],
    answer: 1,
  },
  {
    text: 'Assertion (A): Passengers lurch forward when a moving bus stops suddenly. Reason (R): A body in motion tends to stay in motion.',
    options: [
      'Both A and R are true and R explains A',
      'Both A and R are true but R does not explain A',
      'A is true but R is false',
      'A is false but R is true',
    ],
    answer: 1,
  },
  {
    text: 'A ball of mass 0.15 kg moving at 20 m/s is hit straight back with the same speed. The impulse on it is',
    options: ['3 N s', '6 N s', '1.5 N s', 'zero'],
    answer: 2,
  },
  {
    text: 'A 5 kg block rests on a floor with μs = 0.4. The least horizontal force that starts it moving is',
    options: ['2 N', '12.5 N', '20 N', '50 N'],
    answer: 3,
  },
];

function Sheet({ children, cut = true }: { children: ReactNode; cut?: boolean }) {
  return (
    <div className="he-sheet relative mx-auto w-full max-w-[560px]">
      <div
        className={`he-sheet-body relative overflow-hidden bg-white px-[6%] pt-[5%] pb-[4%] text-black shadow-[0_1px_3px_rgba(0,0,0,0.15)] ${cut ? 'aspect-[210/250]' : ''}`}
      >
        {children}
        {cut && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-linear-to-t from-white to-transparent" />
        )}
      </div>
    </div>
  );
}

function PaperHeader({ title, meta }: { title: string; meta: [string, string, string] }) {
  return (
    <header className="mb-[1em] border-black border-b-[1.5pt] pb-[0.5em] text-center">
      <p className="text-[1.25em] font-bold uppercase tracking-wide">Sunrise Public School</p>
      <p className="text-[1.1em] font-bold">{title}</p>
      <p className="mt-[0.4em] flex justify-between gap-2 border-black border-t-[0.5pt] pt-[0.3em] text-[0.9em] font-semibold">
        {meta.map((m) => (
          <span key={m}>{m}</span>
        ))}
      </p>
    </header>
  );
}

function Desk({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-0 flex-1 overflow-hidden rounded-xl bg-zinc-200 p-2.5 sm:p-3">
      {children}
    </div>
  );
}

function PaperToolbar({ keyOn }: { keyOn: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span
        className={`${TOOL} ${keyOn ? 'border-emerald-300 bg-emerald-50 text-emerald-900' : ''}`}
      >
        {keyOn ? 'Hide answer key' : 'Show answer key'}
      </span>
      <span className={`${TOOL} max-sm:hidden`}>
        <SlidersHorizontal className="size-3.5" />
        Layout
      </span>
      <span className="text-[10.5px] text-zinc-500">A4 pages: {keyOn ? 2 : 1}</span>
      <span className="flex-1" />
      {!keyOn && (
        <span className={TOOL}>
          <BookmarkPlus className="size-3.5" />
          Save as class test
        </span>
      )}
      <span className={`${TOOL} max-lg:hidden`}>
        <Printer className="size-3.5" />
        Print
      </span>
    </div>
  );
}

export function McqPaperArtifact() {
  return (
    <div className="flex h-full min-h-0 flex-col gap-2.5">
      <PaperToolbar keyOn={false} />
      <Desk>
        <Sheet>
          <PaperHeader
            title="NEET Practice Test · Physics · Laws of Motion"
            meta={['Time: 10 min', 'Batch B2', 'Max. Marks: 32']}
          />
          <p className="mb-[0.5em] border-black border-y-[0.5pt] py-[0.15em] text-center font-bold uppercase tracking-wide">
            Section A · Physics
          </p>
          <ol className="he-cols">
            {MCQS.map((q, i) => (
              <li key={q.text} className="he-avoid he-in mb-[0.7em]" style={delay(620 + i * 45)}>
                <p>
                  <b>{i + 1}.</b> {q.text}
                </p>
                <p
                  className={`mt-[0.2em] grid gap-x-[1em] pl-[1em] ${q.options[0].length > 14 ? 'grid-cols-1' : 'grid-cols-2'}`}
                >
                  {q.options.map((o, k) => (
                    <span key={o}>
                      ({k + 1}) {o}
                    </span>
                  ))}
                </p>
              </li>
            ))}
          </ol>
        </Sheet>
      </Desk>
    </div>
  );
}

export function AnswerKeyArtifact() {
  return (
    <div className="flex h-full min-h-0 flex-col gap-2.5">
      <PaperToolbar keyOn />
      <p
        className="he-in flex flex-wrap items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-[11px] text-emerald-900"
        style={delay(700)}
      >
        <span className="min-w-0 flex-1">
          Saved to Class Tests as “Laws of Motion · NEET practice”, 8 questions.
        </span>
        <span className={TOOL}>
          <ExternalLink className="size-3.5" />
          Open test
        </span>
      </p>
      <Desk>
        <Sheet cut={false}>
          <header className="mb-[0.8em] border-black border-b-[1pt] pb-[0.4em]">
            <p className="font-semibold">Sunrise Public School</p>
            <p className="text-[1.15em] font-bold">Answer key · Laws of Motion · NEET practice</p>
          </header>
          <ol className="grid grid-cols-4 gap-x-[1.5em] gap-y-[0.35em] tabular-nums">
            {MCQS.map((q, i) => (
              <li key={q.text} className="he-in" style={delay(560 + i * 50)}>
                <b>{i + 1}.</b> ({q.answer}) {q.options[q.answer - 1]}
              </li>
            ))}
          </ol>
          <p className="mt-[1em] font-bold">Explanations</p>
          <ol className="mt-[0.3em] grid gap-[0.3em]">
            <li>1. F = mΔv/Δt = 2 × 4 / 0.5 = 16 N.</li>
            <li>2. T = m(g + a) = 1000 × (10 + 2) = 12000 N.</li>
            <li>3. tan θ = μs = 0.75, so θ = 37°.</li>
            <li>4. Momentum is conserved: 4v = 0.01 × 400, so v = 1 m/s.</li>
          </ol>
        </Sheet>
      </Desk>
    </div>
  );
}

const WRITTEN: { section: string; items: { q: string; marks: number }[] }[] = [
  {
    section: 'Section A · 2 marks each',
    items: [
      { q: 'State the two laws of refraction of light.', marks: 2 },
      {
        q: 'The refractive index of diamond is 2.42. What is the meaning of this statement?',
        marks: 2,
      },
    ],
  },
  {
    section: 'Section B · 3 marks',
    items: [
      {
        q: 'An object 4 cm high is placed 25 cm in front of a concave mirror of focal length 15 cm. Find the position, nature and size of the image.',
        marks: 3,
      },
    ],
  },
  {
    section: 'Section C · 5 marks',
    items: [
      {
        q: 'Draw ray diagrams to show the image formed by a convex lens when the object is placed (a) between F₁ and 2F₁ (b) beyond 2F₁. State the nature and size of the image in each case.',
        marks: 5,
      },
    ],
  },
];

export function WrittenPaperArtifact() {
  let n = 0;
  return (
    <div className="flex h-full min-h-0 flex-col gap-2.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className={TOOL}>Show answers</span>
        <span className="text-[10.5px] text-zinc-500">A4 pages: 1</span>
        <span className="flex-1" />
        <span className={TOOL}>
          <BookmarkPlus className="size-3.5" />
          Save as class test
        </span>
        <span className={`${TOOL} max-lg:hidden`}>
          <Printer className="size-3.5" />
          Print
        </span>
      </div>
      <Desk>
        <Sheet>
          <PaperHeader
            title="Class 10 · Science · Light – Reflection and Refraction"
            meta={['Time: 30 min', 'CBSE', 'Max. Marks: 12']}
          />
          {WRITTEN.map((s, si) => (
            <section key={s.section} className="he-in mb-[0.8em]" style={delay(620 + si * 70)}>
              <p className="mb-[0.4em] border-black border-y-[0.5pt] py-[0.15em] text-center font-bold uppercase tracking-wide">
                {s.section}
              </p>
              {s.items.map((item) => {
                n += 1;
                return (
                  <p key={item.q} className="mb-[0.45em] flex gap-[0.6em]">
                    <b>{n}.</b>
                    <span className="flex-1">{item.q}</span>
                    <b className="tabular-nums">[{item.marks}]</b>
                  </p>
                );
              })}
            </section>
          ))}
        </Sheet>
      </Desk>
    </div>
  );
}
