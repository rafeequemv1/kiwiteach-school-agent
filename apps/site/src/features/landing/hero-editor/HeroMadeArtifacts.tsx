import { ChevronLeft, ChevronRight, Download, MonitorPlay, RotateCcw } from 'lucide-react';
import { delay } from './heroBits';

/**
 * The Slides, Mindmap and Cards tabs as the app draws them
 * (ai-chat/made/slide-deck.tsx, mind-map.tsx, flashcard-deck.tsx).
 */

const BASE =
  'inline-flex h-7 shrink-0 items-center gap-1 rounded-md border px-2 text-[11px] font-medium';
const TOOL = `${BASE} border-zinc-200 bg-white text-zinc-700`;
const DARK = `${BASE} border-zinc-800 bg-zinc-900 px-3 text-white`;

/** The deck's theme (slide-shapes.ts THEME). */
const TEAL = {
  title: '#0f172a',
  body: '#1e293b',
  accent: '#0f766e',
  soft: '#ccfbf1',
  pale: '#f0fdfa',
};

const SLIDES = [
  'Photosynthesis in Higher Plants',
  'Where it happens',
  'Pigments and light',
  'Light reactions vs Calvin cycle',
  'Photolysis of water',
  'C₃ and C₄ plants',
  'Photorespiration',
  'Factors affecting rate',
];

export function SlidesArtifact() {
  return (
    <figure className="grid min-w-0 gap-2.5">
      <figcaption className="flex flex-wrap items-center gap-1.5">
        <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold">Slide deck</span>
        <span className="text-[11px] text-zinc-500 tabular-nums">Slide 4 of 8</span>
        <span className={DARK}>
          <MonitorPlay className="size-3.5" />
          Present
        </span>
        <span className={`${TOOL} max-md:hidden`}>
          <Download className="size-3.5" />
          Download PowerPoint
        </span>
      </figcaption>
      <div className="aspect-video overflow-hidden rounded-lg border border-zinc-200 bg-white p-[4.5%] shadow-sm">
        <div className="flex h-full flex-col">
          <p className="text-[clamp(11px,2.2vw,19px)] font-bold" style={{ color: TEAL.title }}>
            Light reactions vs Calvin cycle
          </p>
          <span className="mt-1 block h-[3px] w-12 rounded" style={{ background: TEAL.accent }} />
          <div className="mt-[3%] grid flex-1 grid-cols-2 gap-[3%]">
            {[
              {
                head: 'Light reactions',
                where: 'Grana thylakoids',
                items: [
                  'Photolysis of water releases O₂',
                  'PS II and PS I excite electrons',
                  'ATP and NADPH formed',
                ],
              },
              {
                head: 'Calvin cycle',
                where: 'Stroma',
                items: [
                  'RuBisCO fixes CO₂ on RuBP',
                  '3-PGA reduced using ATP, NADPH',
                  'RuBP regenerated',
                ],
              },
            ].map((col, i) => (
              <div
                key={col.head}
                className="he-in rounded-md border p-[5%]"
                style={{ ...delay(760 + i * 90), borderColor: TEAL.soft, background: TEAL.pale }}
              >
                <p
                  className="text-[clamp(8px,1.35vw,12.5px)] font-semibold"
                  style={{ color: TEAL.accent }}
                >
                  {col.head} · {col.where}
                </p>
                <ul
                  className="mt-1 grid gap-0.5 text-[clamp(7px,1.15vw,11px)] leading-snug"
                  style={{ color: TEAL.body }}
                >
                  {col.items.map((t) => (
                    <li key={t}>• {t}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="grid grid-cols-8 gap-1">
        {SLIDES.map((title, i) => (
          <div
            key={title}
            className={`he-in aspect-video overflow-hidden rounded-[4px] border bg-white p-[6%] ${i === 3 ? 'border-teal-600 ring-1 ring-teal-600' : 'border-zinc-200'}`}
            style={delay(820 + i * 30)}
          >
            <span
              className="block h-[3px] w-3/4 rounded-full"
              style={{ background: i === 0 ? TEAL.accent : '#cbd5e1' }}
            />
            <span className="mt-[10%] block h-[2px] w-1/2 rounded-full bg-zinc-200" />
            <span className="mt-[6%] block h-[2px] w-2/3 rounded-full bg-zinc-200" />
          </div>
        ))}
      </div>
    </figure>
  );
}

/** mind-map.tsx's branch colours. */
const BRANCH = ['#4f46e5', '#0f766e', '#b45309', '#be123c'];

const MAP: { label: string; kids: string[] }[] = [
  { label: 'Cell theory', kids: ['Schleiden & Schwann', 'Virchow: cells from cells'] },
  { label: 'Prokaryotic', kids: ['No nuclear membrane', '70S ribosomes'] },
  { label: 'Eukaryotic', kids: ['Membrane-bound organelles', '80S ribosomes'] },
  { label: 'Organelles', kids: ['Mitochondria · ATP', 'Golgi · packaging'] },
];

export function MindMapArtifact() {
  const rootY = 150;
  return (
    <figure className="grid min-w-0 gap-2.5">
      <figcaption className="flex flex-wrap items-center gap-1.5">
        <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold">Mind map</span>
        <span className={TOOL}>Collapse branches</span>
        <span className={`${TOOL} max-md:hidden`}>Download PNG</span>
      </figcaption>
      <div className="overflow-hidden rounded-lg border border-zinc-200 bg-white">
        <svg viewBox="0 0 520 300" className="block h-auto w-full" aria-hidden="true">
          <rect x="14" y={rootY - 17} width="104" height="34" rx="17" fill="#111827" />
          <text
            x="66"
            y={rootY + 4}
            textAnchor="middle"
            fontSize="11.5"
            fontWeight="700"
            fill="#fff"
          >
            Cell: Unit of Life
          </text>
          {MAP.map((b, i) => {
            const y = 42 + i * 72;
            const colour = BRANCH[i] ?? '#4f46e5';
            return (
              <g key={b.label} className="he-in" style={delay(700 + i * 90)}>
                <path
                  d={`M118 ${rootY} C 150 ${rootY}, 140 ${y}, 172 ${y}`}
                  fill="none"
                  stroke={colour}
                  strokeWidth="2"
                />
                <rect x="172" y={y - 13} width="98" height="26" rx="13" fill={colour} />
                <text
                  x="221"
                  y={y + 4}
                  textAnchor="middle"
                  fontSize="10.5"
                  fontWeight="600"
                  fill="#fff"
                >
                  {b.label}
                </text>
                {b.kids.map((k, j) => {
                  const ky = y - 15 + j * 30;
                  return (
                    <g key={k}>
                      <path
                        d={`M270 ${y} C 290 ${y}, 285 ${ky}, 306 ${ky}`}
                        fill="none"
                        stroke={colour}
                        strokeWidth="1.4"
                      />
                      <rect
                        x="306"
                        y={ky - 10}
                        width="200"
                        height="20"
                        rx="10"
                        fill="#fff"
                        stroke={colour}
                      />
                      <text x="316" y={ky + 3.5} fontSize="9.5" fill="#111827">
                        {k}
                      </text>
                    </g>
                  );
                })}
              </g>
            );
          })}
        </svg>
      </div>
    </figure>
  );
}

export function FlashcardsArtifact() {
  return (
    <figure className="grid min-w-0 gap-2.5">
      <figcaption className="flex items-center gap-2">
        <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold">
          Osmosis and Water Potential
        </span>
        <span className="text-[11px] text-zinc-500 tabular-nums">3 / 12</span>
      </figcaption>
      <div className="relative mx-auto aspect-[4/3] w-full max-w-[340px] [perspective:900px]">
        <span className="absolute inset-0 translate-x-2 translate-y-2 rotate-2 rounded-2xl border border-zinc-300 bg-white" />
        <span className="he-flip relative block size-full">
          <span className="he-face absolute inset-0 flex flex-col rounded-2xl border border-zinc-300 bg-white px-5 py-5 text-zinc-900 shadow-md">
            <span className="mb-2 text-[9.5px] font-semibold tracking-[0.12em] text-zinc-400 uppercase">
              Prompt
            </span>
            <span className="text-[clamp(13px,1.6vw,17px)] font-semibold leading-snug">
              What is the water potential of pure water at atmospheric pressure?
            </span>
            <span className="mt-auto text-center text-[10px] text-zinc-400">
              Swipe · tap to flip · ← →
            </span>
          </span>
          <span className="he-face he-face-back absolute inset-0 flex flex-col rounded-2xl border border-zinc-300 bg-white px-5 py-5 text-zinc-900 shadow-md">
            <span className="mb-2 text-[9.5px] font-semibold tracking-[0.12em] text-zinc-400 uppercase">
              Answer
            </span>
            <span className="text-[clamp(13px,1.6vw,17px)] font-semibold leading-snug">
              Zero (Ψw = 0). Adding solute makes it negative, so water moves from higher to lower
              Ψw.
            </span>
            <span className="mt-auto text-center text-[10px] text-zinc-400">
              Swipe · tap to flip · ← →
            </span>
          </span>
        </span>
      </div>
      <div className="flex items-center justify-between gap-2">
        <span className={TOOL}>
          <ChevronLeft className="size-3.5" />
          Prev
        </span>
        <span className={DARK}>
          <RotateCcw className="size-3" />
          Flip
        </span>
        <span className={TOOL}>
          Next
          <ChevronRight className="size-3.5" />
        </span>
      </div>
    </figure>
  );
}
