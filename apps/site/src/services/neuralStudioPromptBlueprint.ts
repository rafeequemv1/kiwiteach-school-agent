/**
 * Single source of truth for the static "format protocols" block inside
 * `generateQuizQuestions` (Neural Studio / Question DB forge).
 * Admin → Prompts → "Neural Studio forge" documents the full assembly.
 */

/** Appended to system "Distractors" + forge protocols — batch-level variety, not forced on every item. */
export const CHOICE_DIVERSITY_BATCH_RULES = `
OPTION FORMAT MIX (BATCH-LEVEL — NOT EVERY ITEM):
Across all items in this response, vary how the four options (A–D) are built. These are approximate targets for the batch as a whole; do not cram every pattern into every question.

- **Numerical / quantitative options (aim ~25–35% of items when the chapter supports math or data):** For that share, centre the option set on numbers: concrete values, short expressions, or answers with correct units. Wrong options should mirror real exam slips—wrong powers of ten, rounding, dropped factors (e.g. 2, π), sign errors, misapplied constants, or same-order-of-magnitude blunders—not absurd unrelated numbers.

- **Near-miss / “looks similar” distractors (aim ~25–35% of items):** For that share, make wrong options deliberately easy to confuse at a glance: parallel phrasing, same structure or units, adjacent concepts, swapped labels, or organic/chemistry pairs that differ by one step or stereochemistry. The student must use reasoning, not typography tricks, to separate correct from incorrect.

- **Rest of the batch:** Conceptual or mixed option styles as the topic demands — still application-based, never bare definitions. Easy items may use gentler distractors; Hard items must still satisfy Difficulty + distractor rules.`;

export const FORGE_FORMAT_PROTOCOLS = `
  NEET QUALITY LOCK (EVERY ITEM — NON-NEGOTIABLE):
  - Write real NTA NEET (UG) questions. Challenge comes from conceptual thinking, not difficult English or invented puzzles.
  - No introductory fluff. Start in the problem. No unused background, no “consider the following” padding.
  - No direct recall at Easy, Medium, or Hard. Every item requires comparison, linking, interpretation, or elimination.
  - Chapter language only. No coaching jargon and no terms from outside this chapter (including distractors).
  - Options are short and clean. Never put explanations or “because…” inside an option. Exactly one unambiguous correct answer.
  - Good distractors = typical student slips / near-misses, not fillers.
  - Explanations prove why the key follows from the given concepts. Do not add outside information.
  - Easy = short application; Medium = standard paper reasoning; Hard = tighter conceptual demand — not harder wording.
  - The JSON "difficulty" field must match how hard the item actually is to solve.

${CHOICE_DIVERSITY_BATCH_RULES}

  STYLE PROTOCOLS (STRICT):
  1. mcq: Standard 4-option single correct choice.
  2. reasoning (Assertion–Reason): Stem must present Assertion (A) and Reason (R). Options MUST be the standard NTA set (wording may be concise but meaning-identical):
     (1) Both A and R are true and R is the correct explanation of A
     (2) Both A and R are true but R is not the correct explanation of A
     (3) A is true but R is false
     (4) A is false but R is true
  3. matching (MANDATORY):
     - You MUST populate "columnA" and "columnB" with the actual list items (exactly 4 strings each).
     - **TEXT FORMATTING**: If you describe the columns in the question text or explanation, refer to them as "Column A" and "Column B".
  4. statements: Statement I and Statement II. Options MUST be the standard NTA set (meaning-identical):
     (1) Both statements are correct
     (2) Both statements are incorrect
     (3) Statement I is correct, Statement II is incorrect
     (4) Statement I is incorrect, Statement II is correct

  MATH IN JSON (STEM, OPTIONS, EXPLANATION):
  - Follow the **Latex** system prompt: double-escaped backslashes, every formula in \`$...$\` (or \`$$...$$\`), use \`\\dfrac\` not slash fractions, \`\\times\` / \`\\log\` / \`\\Delta\` as needed.
  - Do not emit placeholder strings or non-LaTeX markup in explanations.
  - Pure ASCII LaTeX only — never Unicode math characters (ħ, α, β, etc.); use \`$\\hbar$\`, \`$\\alpha$\`, \`$\\beta$\`.`;

export interface NeuralDocSection {
  title: string;
  body: string;
}

/** Read-only documentation shown in Admin → Prompts (Neural Studio forge tab). */
export const NEURAL_STUDIO_FORGE_SECTIONS: NeuralDocSection[] = [
  {
    title: 'Where this runs',
    body: `Question generation for Neural Studio / Question DB uses \`generateQuizQuestions\` in \`src/services/geminiService.ts\`. The model receives one \`user\` turn whose \`parts\` are: (1) the main text prompt, (2) optional \`SOURCE MATERIAL\` text, (3) optional \`REFERENCE DIAGRAM n\` image parts.`,
  },
  {
    title: '1. System blocks (editable in this screen)',
    body: `These are concatenated at the start of the main prompt, in order:\n• General\n• Difficulty\n• Explanation\n• Distractors\n• Chemistry\n• Latex\n• Figure — only when the run requests figures (figureCount > 0)\n\nAfter **Figure**, when keywords in the forge topic match, an extra **subject-specific figure** block is appended from browser localStorage \`kiwiteach_neet_figure_prompts_by_subject\` (editable under Admin → Prompts → NEET → **Figure prompts & atlas**).\n\nText is loaded via \`getSystemPrompt(...)\` (and KB prompt sets): values from localStorage \`kiwiteach_system_prompts\` override defaults in \`SYSTEM_PROMPTS\` / \`DEFAULT_PROMPTS\` in code.`,
  },
  {
    title: '2. Style mandate (question types)',
    body: `Built from your type selection: either a single type string (e.g. all MCQ) or exact/ratio counts for mcq / reasoning / matching / statements. See \`styleInstruction\` in geminiService.`,
  },
  {
    title: '3. Difficulty mandate',
    body: `Either one difficulty for all items, or exact Easy / Medium / Hard counts. See \`difficultyInstruction\`.`,
  },
  {
    title: '4. Visual mandate',
    body: `If figureCount > 0: instructions for figurePrompt, sourceImageIndex, tracing rules, and label sync. If zero: explicit text-only constraint. See \`visualInstruction\`.`,
  },
  {
    title: '5. Syllabus & exclusions',
    body: `Optional authorized \`topic_tag\` list and optional forbidden topic labels. See \`syllabusInstruction\` and \`exclusionInstruction\`.`,
  },
  {
    title: '6. Format protocols (fixed block)',
    body: `The following block is always appended after the above (same string as in code). It includes NEET FORGE GOAL plus OPTION FORMAT MIX (batch targets for numeric options and near-miss distractors):\n\n${FORGE_FORMAT_PROTOCOLS.trim()}`,
  },
  {
    title: '7. World-class tuning',
    body: `Optional blocks when enabled:\n• PYQ DNA — past-question style mimic\n• Applied-stem mode (short experiment/application; no padding)\n• Deceptive distractors mode\n\nThen compliance checks (exact count, difficulty match, short explanations for label-ID questions) and chapter/topic line.`,
  },
  {
    title: '8. Source material & diagrams',
    body: `After the main prompt text, the API appends truncated chapter text as \`SOURCE MATERIAL:\` and each source image as \`REFERENCE DIAGRAM {index}:\` plus inline image data.`,
  },
  {
    title: '9. Response schema',
    body: `Gemini is called with \`responseMimeType: application/json\` and a schema: an array of objects with fields text, type, difficulty, explanation, options, correctIndex, figurePrompt, sourceImageIndex, topic_tag, columnA, columnB. Required: text, difficulty, explanation, options, correctIndex, type, topic_tag.\n\nThe model is instructed (order-locked when counts are mixed) to match **content depth** to each tier per the Difficulty system prompt; there is no separate server-side relabelling pass.`,
  },
  {
    title: '10. Figure image models',
    body: `Figure synthesis (\`generateCompositeFigures\`, \`generateOneSyntheticFigure\`) uses the Admin **Image model** selector. Catalog: \`GEMINI_IMAGE_MODELS\` + \`OPENAI_IMAGE_MODELS\` in \`src/services/geminiModelCatalog.ts\`; API resolves retired ids via \`server-lib/geminiModelCatalog.ts\`.\n\n**GA Gemini image ids** ([changelog](https://ai.google.dev/gemini-api/docs/changelog)):\n• \`gemini-3-pro-image\` — Nano Banana Pro; default for trace-heavy NEET diagrams.\n• \`gemini-3.1-flash-image\` — Nano Banana 2; faster batches, video-to-image context.\n• \`gemini-3.1-flash-lite-image\` — Nano Banana Lite (Jun 30 2026 GA); ultra-low latency / lowest cost.\n\nPreview ids (\`*-image-preview\`) alias to the GA rows above. Native models need \`responseModalities: ['IMAGE','TEXT']\` (\`geminiImageGenerateConfig\`).`,
  },
  {
    title: '11. Other Gemini calls',
    body: `Composite figure generation (\`generateCompositeStyleVariants\`, \`generateCompositeFigures\`) can batch up to **four** prompts per image API call on a uniform **square 2×2 grid**, then split client-side (\`splitBase64ImageTo2x2Grid\`). Admin UI defaults this **batch + slice** mode on; turning it off uses **one image call per figure**. On batch failure, single-image fallback runs per prompt. Prompt refinement (\`refineSystemPrompt\`) uses separate templates in the same service file.`,
  },
  {
    title: '12. Paper derived synthesis mode',
    body: `Forge → **Derive** tab (\`ForgeDerivePanel\`) derives bank questions from **reference_questions** or **pyq_questions_neet**. Select sources (filter by subject/chapter/topic), run \`deriveQuestionsFromSource\`, save to \`question_bank_neet\` using **source chapter_name + topic_tag** (matched to KB chapter; no AI topic assignment). Lineage in \`forge_derivation_links\`. HTML sources: Admin → Reference Questions.`,
  },
];
