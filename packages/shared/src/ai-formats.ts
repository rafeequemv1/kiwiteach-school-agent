/**
 * What the AI chat makes (decisions 0014 and 0019): an ordinary answer, a
 * fenced block the app draws (slides, mind map, flash cards, lesson plan,
 * descriptive paper), or the calendar, which uses the agent's calendar tools.
 * The old School Agent's skills, as formats the teacher picks or Auto detects.
 */
export const ANSWER_FORMATS = [
  'answer',
  'slides',
  'mindmap',
  'flashcards',
  'lessonplan',
  'descriptive',
  'calendar',
] as const;
type Format = (typeof ANSWER_FORMATS)[number];

/** Formats typed in full at the start of a question, as the old app's "@flashcards …". */
const MENTIONS: Record<string, Format> = {
  slides: 'slides',
  presentation: 'slides',
  mindmap: 'mindmap',
  flashcards: 'flashcards',
  lessonplan: 'lessonplan',
  descriptive: 'descriptive',
  calendar: 'calendar',
};

/** "@slides Atoms" or "@flashcards cells" typed in full: the format, and the question without it. */
export function leadingFormat(question: string): { format: Format | null; rest: string } {
  const m = /^@([a-z]+)\b\s*/i.exec(question);
  const format = m ? MENTIONS[m[1]?.toLowerCase() ?? ''] : undefined;
  if (!m || !format) return { format: null, rest: question };
  return { format, rest: question.slice(m[0].length) || question };
}

/**
 * In Auto, what the teacher asked to be made, from the words they used, as
 * the old app's skill routing did: "make a PPT on cells" wants a deck, "12
 * flash cards on osmosis" a deck of cards, "subjective test on optics" a
 * descriptive paper and "what is scheduled this week" the calendar. The more
 * specific kinds are checked first ("flash card deck" is not a slide deck).
 */
const ASKED: [Format, RegExp][] = [
  ['mindmap', /\b(mind[\s-]?maps?|concept[\s-]?maps?)\b/],
  ['flashcards', /\b(flash[\s-]?cards?|revision[\s-]cards?|study[\s-]cards?)\b/],
  ['slides', /\b(pptx?|power\s?points?|slides?|slide[\s-]?decks?|decks?|presentations?)\b/],
  ['lessonplan', /\b(lesson[\s-]?plans?|teaching[\s-]plans?|class[\s-]plans?)\b/],
  [
    'descriptive',
    /\b(descriptive|subjective|long[\s-]answers?|short[\s-]answers?|essay[\s-]type|written[\s-](test|paper|exam))\b/,
  ],
  ['calendar', /\b(calendar|schedul\w*|reschedul\w*)\b/],
];

export function askedFormat(question: string): Format | null {
  const q = question.toLowerCase();
  for (const [format, words] of ASKED) if (words.test(q)) return format;
  return null;
}

/** Formats the app draws from a fenced block in the answer (not the calendar, which is a tool). */
export const DRAWN_FORMATS = [
  'slides',
  'mindmap',
  'flashcards',
  'lessonplan',
  'descriptive',
] as const satisfies readonly Format[];

/**
 * Asking for an MCQ paper, quiz or test: the agent makes a class test, so it
 * goes to the tools whatever skill or format the chat has switched on.
 */
const MCQ_STRONG =
  /\b(mcqs?|multiple[\s-]choice|objective|quiz\w*|neet|jee|iiser|iat|mock[\s-]tests?|online[\s-](tests?|exams?))\b/;
/** A paper or test without saying which kind: MCQs, unless a skill says otherwise. */
const MCQ_WEAK =
  /\b(sample[\s-](test|question[\s-])?papers?|question[\s-]papers?|test[\s-]papers?|class[\s-]tests?)\b/;

/** "strong": MCQs named; "weak": a paper or test of no named kind; null: neither (or another format named). */
export function mcqAsk(question: string): 'strong' | 'weak' | null {
  const q = question.toLowerCase();
  if (askedFormat(q) !== null) return null;
  if (MCQ_STRONG.test(q)) return 'strong';
  return MCQ_WEAK.test(q) ? 'weak' : null;
}

export function asksForMcq(question: string): boolean {
  return mcqAsk(question) !== null;
}

/** What one question uses: words naming a format, or MCQs, win over the format switched on. */
export function routeFormat(question: string, pinned: Format | null): Format {
  return (
    askedFormat(question) ?? (mcqAsk(question) === 'strong' ? 'answer' : null) ?? pinned ?? 'answer'
  );
}

const STOP = new Set([
  'the',
  'and',
  'for',
  'with',
  'make',
  'my',
  'a',
  'an',
  'of',
  'to',
  'in',
  'on',
]);
const wordsOf = (s: string) =>
  s
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !STOP.has(w));

/**
 * The teacher's installed skill a question names, as the old app's skill
 * routing did: every word of the skill's name is in the question ("make a
 * CBSE question paper on light" → "CBSE question paper"). The longest name wins.
 */
export function matchSkill<T extends { id: string; name: string }>(
  question: string,
  skills: readonly T[],
): T | null {
  const said = new Set(wordsOf(question).map((w) => w.replace(/s$/, '')));
  let best: { skill: T; size: number } | null = null;
  for (const skill of skills) {
    const name = wordsOf(skill.name).map((w) => w.replace(/s$/, ''));
    if (name.length === 0 || !name.every((w) => said.has(w))) continue;
    if (!best || name.length > best.size) best = { skill, size: name.length };
  }
  return best?.skill ?? null;
}
