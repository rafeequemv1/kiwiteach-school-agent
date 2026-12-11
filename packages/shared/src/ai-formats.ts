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
