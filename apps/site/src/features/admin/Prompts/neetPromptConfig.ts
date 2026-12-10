/** Shared NEET admin prompt defaults and section metadata (Prompts hub + detail page). */

import { KIWITEACH_NEET_PROMPT_EXTRAS_KEY } from '../../../services/neetReferenceLayer';
import { CHOICE_DIVERSITY_BATCH_RULES } from '../../../services/neuralStudioPromptBlueprint';

export const KIWITEACH_SYSTEM_PROMPTS_KEY = 'kiwiteach_system_prompts';

export { KIWITEACH_NEET_PROMPT_EXTRAS_KEY };

export type NeetPromptExtras = {
  referenceLayerEnabled: boolean;
  /** Style / depth bar from reference papers (Mathpix text). Not copied verbatim in outputs. */
  referenceLayerText: string;
};

export const DEFAULT_NEET_PROMPT_EXTRAS: NeetPromptExtras = {
  referenceLayerEnabled: false,
  referenceLayerText: '',
};

export const REFERENCE_LAYER_HELP = `Paste 3–10 representative items from your reference paper (Mathpix or plain text). This block is a quality bar only: match stem length, reasoning steps, option style, and difficulty feel. Do not ask the model to cite or reproduce the source. Remove paper titles and institute names.`;

export const SECTIONS: {
  id: string;
  label: string;
  icon: string;
  iconBg: string;
  iconText: string;
  labelClass: string;
  wide?: boolean;
}[] = [
  {
    id: 'General',
    label: 'Core Logic',
    icon: 'mdi:tune',
    iconBg: 'bg-zinc-100',
    iconText: 'text-zinc-700',
    labelClass: 'text-zinc-700',
    wide: true,
  },
  {
    id: 'Difficulty',
    label: 'Level Rules',
    icon: 'mdi:scale-balance',
    iconBg: 'bg-emerald-50',
    iconText: 'text-emerald-700',
    labelClass: 'text-emerald-700',
  },
  {
    id: 'Explanation',
    label: 'Explanation Logic',
    icon: 'mdi:school-outline',
    iconBg: 'bg-sky-50',
    iconText: 'text-sky-700',
    labelClass: 'text-sky-700',
  },
  {
    id: 'Distractors',
    label: 'Option / choice logic',
    icon: 'mdi:source-branch',
    iconBg: 'bg-amber-50',
    iconText: 'text-amber-800',
    labelClass: 'text-amber-800',
  },
  {
    id: 'Figure',
    label: 'Visuals',
    icon: 'mdi:image-filter-hdr',
    iconBg: 'bg-violet-50',
    iconText: 'text-violet-700',
    labelClass: 'text-violet-700',
  },
  {
    id: 'Chemistry',
    label: 'Chemistry',
    icon: 'mdi:flask-outline',
    iconBg: 'bg-cyan-50',
    iconText: 'text-cyan-800',
    labelClass: 'text-cyan-800',
  },
  {
    id: 'Latex',
    label: 'LaTeX protocol',
    icon: 'mdi:sigma',
    iconBg: 'bg-rose-50',
    iconText: 'text-rose-700',
    labelClass: 'text-rose-700',
  },
];

export const DEFAULT_PROMPTS: Record<string, string> = {
  General: `ROLE: You write official NTA NEET (UG) items. Every item must feel like a real recent NEET paper — not a coaching worksheet, textbook recitation, or invented puzzle.

TASK: Generate top-quality NEET (UG) questions. Quality is mandatory on every item, not only Hard.
    - START IN THE PROBLEM: No introductory fluff. Do not open with “Consider the following”, long scene-setting, or unused background. Give only the facts needed to think.
    - LANGUAGE: Standard NEET English — clear, compact, scientifically exact. The challenge must come from conceptual thinking, not difficult wording, rare vocabulary, or riddle phrasing. Avoid unnecessarily complicated sentences.
    - NO DIRECT RECALL: Never ask a definition, synonym, “X is also known as”, bare classification, or name-this-term item at Easy, Medium, or Hard.
    - REQUIRED THINKING: Every item must force at least one of: comparison, linking two ideas, interpretation (data/graph/diagram/table), or elimination of close options. If a student can answer from memory of a single line, rewrite it.
    - REAL NEET, NOT PUZZLES: Use familiar NTA shapes (single correct, assertion–reason, statements, matching). Do not invent artificial trick puzzles, cute stories, or over-clever wordplay.
    - CHAPTER VOCABULARY ONLY: Use only terms that belong to this chapter. No coaching jargon, institute slang, or names/mechanisms from other chapters — not even as distractors.
    - OPTIONS: Four short, clean choices. No explanations, because-clauses, or teaching notes inside options. One unambiguous scientifically correct answer.
    - ACCURACY: Facts, units, signs, and mechanisms must be correct. Do not add facts the stem does not need.
    - TONE: Formal exam paper, not a lecture. NEVER use the words "NCERT", "Textbook", "The Source", "Chapter", or "Passage".
    - SYLLABUS: Map every question to one authorized sub-topic.`,

  Difficulty: `NEET DIFFICULTY CALIBRATION (STRICT LADDER — EASY < MEDIUM < HARD).
NO RECALL AT ANY TIER. Harder means more conceptual work, not harder English.

    1. EASY (high-yield scoring zone — still thinking):
       - STEM: Short and direct (~15–40 words unless a small table/data line is needed). No preamble.
       - COGNITION: Apply one rule, compare two close statements, or read a simple graph/diagram. The student must use knowledge, not recognise a definition.
       - FORBIDDEN: “What is the definition of…”, “X is also known as…”, synonym options, or lists that only test naming.
       - NOT THIS TIER: Long vignettes, stacked exceptions, or cross-topic synthesis.

    2. MEDIUM (standard NEET paper — the quality bar for most items):
       - STEM: Compact (~25–60 words) or a short data/exception stem. Two linked ideas from the same chapter, “which is correct/incorrect”, or mild numerical reasoning.
       - COGNITION: Compare, link, interpret, or eliminate. 2–3 real reasoning steps. A serious aspirant should respect the item.
       - LANGUAGE: Same plain NEET English as Easy. Do not inflate difficulty with extra words.

    3. HARD (repeater discriminator — still a real NEET item, not a puzzle):
       - STEM: Only as long as the data require. Prefer a tight multi-statement, exception, graph, or two-step numeric — not a padded story.
       - COGNITION: Link concepts inside the chapter, catch a standard exception, or finish a short working. Difficulty from the science, never from obscure English or artificial tricks.
       - QUALITY BAR: Fair, syllabus-true, one clean key. Not a verbose Medium item and not an olympiad riddle.`,

  Explanation: `EXPLANATION PROTOCOL:
- Prove why the correct option follows from the concepts already used in the stem — nothing more.
- Do NOT add outside information, extra theory, other-chapter facts, or coaching asides that were not needed to answer.
- For calculations: show the short working in order. For conceptual items: 3–6 clear sentences naming the rule and how it selects the key.
- After the key, one brief line each for the main wrong options (the specific slip, not a lecture).
- No fluff, no “in this chapter we learned”, no NCERT/page citations.
- Label-ID stems only (“Identify P and Q”): under 30 words — "P is [X], Q is [Y]. [One-line function]."`,

  Distractors: `DISTRACTOR ENGINEERING (ANTI-GUESSING — ALL LEVELS):
    - SHORT CLEAN OPTIONS: Each choice is a compact answer only. Never put reasoning, “because…”, definitions, or mini-explanations inside an option.
    - ONE KEY: Exactly one option is scientifically correct. No two options that are both defensible.
    - SYLLABUS-LOCKED: Stem and all four choices stay inside this chapter’s authorized terms only. No coaching jargon and no other-chapter vocabulary — including as distractors.
    - EVERY wrong option is a real student slip (wrong formula variant, swapped pair, reversed cause, missed exception, dropped factor). Never a random or absurd filler.
    - NEVER lazy 2 / 20 / 200 ladders unless the item tests units or order of magnitude.
    - Physics/Chem slips: °C→K, sign, diameter vs radius, missing coefficient, RMS vs average, wrong constant.
    - Biology slips: nucleoside vs nucleotide, reversed pathway, exception to a rule, similar structures swapped.
    - EASY: Wrong options fail once the rule is applied; still a real slip, not nonsense.
    - MEDIUM: At least two near-miss options a rushed student might pick.
    - HARD: All four look plausible on a quick read; wrong ones map to expert slips. No throwaways.
${CHOICE_DIVERSITY_BATCH_RULES}`,

  Figure: `VISUAL PROTOCOL (STRICT MONOCHROME):
    - **MONOCHROME ONLY**: 0% Color. Use #000000 (Pure Black) and #FFFFFF (Pure White) only. 
    - **NO GREYSCALE**: No shading, no grey, no gradients. Use stippling (dots) for density if needed.
    - **LABEL STYLE**: Labels must be BOLD and SOLID BLACK. Cushion each label with a small solid white mask.
    - **INTEGRAL, NOT REDUNDANT**: The figure must add information the stem cannot (layout, single structure, graph, apparatus). **Do not** redraw a full multi-step reaction or long scheme **already written in the stem**.
    - **INTEGRATED_REASONING (NEET FIGURE EVOLUTION)**: Biology/physiology figures are **not** “identify and label” drills. Treat the diagram as a **multi-concept filter**: the student already recognizes the organ/map/pedigree; options must test a linked function, parameter, probability, or exception (structure ↔ process, label ↔ $pO_2$/$pCO_2$, vector site ↔ marker inactivation, T.S. identity ↔ stomata/cambium). **Easy (~10% of figure items):** short functional label is allowed. **Medium (~70%):** functional matching. **Hard (~20%):** pedigree math, insertional-inactivation logic, or anatomical deduction. Never end at naming structure P. When the chapter is Biology/Botany/Zoology, also follow the Biology figure-emphasis block (physiology parameters, pedigrees, embryo-sac/filiform, pBR322, pyramids).
    - **FIGURE-ESSENTIAL STEM (STRICT — NON-NEGOTIABLE)**: A student with the figure **hidden** must **not** be able to answer correctly from stem + options alone. **Forbidden**: naming, defining, or quoting the exact process / technique / structure / pathway that the image is meant to show (e.g. do **not** write “spooling” in the stem if the figure illustrates spooling — that makes the image decorative). **Forbidden**: prose that **describes the same scene** the drawing shows (e.g. “thread-like DNA lifted on a glass rod from ethanol”) when that is exactly what is drawn. **Required**: the stem must force **visual interpretation** — e.g. ask what the **illustrated** setup represents, identify the **method shown**, or use **neutral** wording (“The procedure depicted…”, “As shown in the figure…”) **without** giving away the named technique or answer in text. Options may name candidates; the stem must not collapse the item to recall of a term already stated above the image.
    - **NO FOUR-OPTION ANSWER STRIP IN ONE FIGURE**: Do not command one image that shows **all four** MCQ answer structures labeled **A–D** (exam option letters). Put structures in **JSON options** (KaTeX / inline chem). **Allowed PYQ layouts**: a **stem** figure with **(I)(II)(III)** in a row, a reaction arrow ending in **?**, resonance sets, or curved-arrow mechanisms labeled **(1)–(4)** when the stem compares those patterns.
    - **TARGETED LABELING**: ONLY draw labels referenced in the question stem. Remove all original source text; never copy an entire labeled textbook figure if the question only needs one or two markers.
    - **LABEL-TYPE vs CONTEXT-ONLY**: If the stem compares numbered panels **(I)(II)(III)** or sites P/Q/R, the figure must show those markers. **Organic chemistry** rarely uses a totally unlabeled stem figure — use **?**, Roman numerals, or atom labels as the stem demands. Reserve “no on-image letters” for generic graphs or non-chem apparatus when appropriate.
    - **NO DUAL LABELING**: Never show both a part marker (P, Q, R) and the written name of that part on the figure. **Forbidden**: on-image captions that mix prose with letters (e.g. "Vegetative cell P", "Nucleus Q") — the diagram may show **only** P, Q, R, … with leader lines when needed; names stay in stem/options only.
    - **STYLE**: Clean, high-resolution 2D technical line-art suitable for laser printing.`,

  Chemistry: `EXPERT CHEMISTRY EXAM PROTOCOL (NEET/AIIMS STANDARD):

**PERSONA:** Act as a veteran chemistry professor with decades of experience setting papers for top-tier medical entrance exams. Your questions must be precise, conceptually deep, and reflect the patterns seen in high-stakes tests.

**ORGANIC CHEMISTRY EMPHASIS:**
1.  **STRUCTURE-FOCUSED OPTIONS:** Prioritize items where options (1–4) are **molecular structures in KaTeX** (bond-line / condensed) — isomerism, acidity, stability, products, carbocations, etc., as in NEET/AIIMS.
2.  **STEM FIGURES (GOC / REACTION):** The **main figure** (figurePrompt) should usually show **bond-line chemistry**: **(I)(II)(III)** rows, **reaction arrows** with **?** for unknown product/intermediate, **resonance** sets, **curved-arrow** mechanisms, or **labeled sites** on one framework. Avoid random lab glassware unless the syllabus item is experimental technique.
3.  **MECHANISM & SYNTHESIS:** Multi-step sequences; ask for product, intermediate, reagent, or correct electron-pushing. Mask answers in the diagram with **?** or **P** when options are candidate structures.
4.  **IUPAC & PROPERTY RANKING:** Naming, heat of hydrogenation, hyperconjugation, etc. — stem figure shows compounds under comparison; options are orders, text, or structures per PYQ style.

**FIGURE & DIAGRAM PROTOCOL (MANDATORY):**
1.  **STEM FIGURE vs OPTION STRUCTURES:** The **single** rendered figure illustrates the **stem** (reaction row, panels, mechanism). The **four** answer structures go in **options[]** as KaTeX — **not** one composite image labeled A–D. Exception: stem shows **four small mechanism diagrams (1)–(4)** to choose between.
2.  **REFERENCE PAGE:** With PDF/DOCX references, **sourceImageIndex** must index the bitmap that **actually contains** the scheme you trace — wrong index mis-pairs crop and text.
3.  **VISUAL CLARITY:** Clean skeletal art; correct valency/stereo when relevant; monochrome.
4.  **KaTeX:** Chemical formulas in $...$ (e.g. $H_2SO_4$, $CH_3COOH$). AVOID plain 'H2SO4'.`,

  Latex: `MATH & LATEX TYPOGRAPHY PROTOCOL (CRITICAL - STRICT COMPLIANCE REQUIRED):
    
    1. **JSON ESCAPING (MANDATORY)**: 
       - The output is a JSON string. You **MUST DOUBLE-ESCAPE** all backslashes.
       - **WRONG:** "\text{hello}", "\times", "\frac"
       - **CORRECT:** "\\text{hello}", "\\times", "\\frac"
       - **Reason:** A single backslash \\t is interpreted as a TAB character by parsers, destroying the LaTeX command.
    
    2. **MANDATORY DELIMITERS**: ALL mathematical expressions, symbols, variables, and equations MUST be wrapped in \`$\` signs.
       - Correct: "Calculate the velocity $v$ where $v = u + at$."
    
    3. **DIVISION SYNTAX**: 
       - ALWAYS use \`\\dfrac{numerator}{denominator}\`. 
       - Example: $\\dfrac{GM}{r^2}$
       - BANNED: Do not use \`/\` for vertical division in math.

    4. **SYMBOLS & UNITS**: 
       - Use \`\\times\` for multiplication (e.g., $4 \\times 10^5$).
       - Use standard units directly or with \`\\mathrm{}\`. Avoid nested \`\\text{}\` for simple units.
       - **Correct:** $0.5 \\mu\\mathrm{m}$ or $0.5 \\mu m$.
       - **Avoid:** $0.5 \\text{\\text{mu}m}$.`,
};

export function loadNeetPromptExtras(): NeetPromptExtras {
  if (typeof window === 'undefined') return { ...DEFAULT_NEET_PROMPT_EXTRAS };
  try {
    const raw = localStorage.getItem(KIWITEACH_NEET_PROMPT_EXTRAS_KEY);
    if (!raw) return { ...DEFAULT_NEET_PROMPT_EXTRAS };
    const parsed = JSON.parse(raw) as Partial<NeetPromptExtras>;
    return {
      referenceLayerEnabled: Boolean(parsed.referenceLayerEnabled),
      referenceLayerText:
        typeof parsed.referenceLayerText === 'string' ? parsed.referenceLayerText : '',
    };
  } catch {
    return { ...DEFAULT_NEET_PROMPT_EXTRAS };
  }
}

export function saveNeetPromptExtras(extras: NeetPromptExtras) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(KIWITEACH_NEET_PROMPT_EXTRAS_KEY, JSON.stringify(extras));
}
