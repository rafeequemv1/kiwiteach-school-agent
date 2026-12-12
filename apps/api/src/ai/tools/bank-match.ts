import { type RawBuilder, type SqlBool, sql } from 'kysely';

/**
 * Matching what a teacher (or the model) calls a class or subject against
 * the names in the question bank. The bank names classes "Plus 1" and
 * "Plus 2" (Kerala higher secondary), never "Class 11", and splits Biology
 * into Botany and Zoology, so "Class 11 Biology" must still find chapters.
 */

const ROMAN: Record<string, number> = { xi: 11, xii: 12, x: 10, ix: 9, viii: 8 };
const WORDS: Record<string, number> = { eleven: 11, twelve: 12, ten: 10, nine: 9 };

/** Phrases that name class 11 or 12 (or another school class), with the class number. */
const CLASS_PATTERNS: [RegExp, (m: RegExpExecArray) => number | null][] = [
  // "Plus 1", "plus one", "+1", "+ 2"
  [/(?:\bplus\s*|\+\s*)(1|2|one|two)\b/i, (m) => (/^(1|one)$/i.test(m[1] ?? '') ? 11 : 12)],
  // "first year PU", "1st PUC", "II PUC", "second year pre-university"
  [
    /\b(first|1st|i|second|2nd|ii)\s*(?:year\s*)?(?:pu|puc|pre[-\s]?university)\b/i,
    (m) => (/^(first|1st|i)$/i.test(m[1] ?? '') ? 11 : 12),
  ],
  // "Class 11", "Std XII", "grade 12th", "11th", "XI"
  [
    /\b(11|12)(?:th)?\b|\b(xii|xi)\b/i,
    (m) => ((m[1] ?? m[2] ?? '').toLowerCase().match(/^(11|xi)$/) ? 11 : 12),
  ],
  [
    /\b(?:class|std|standard|grade)\s*(\d{1,2}|xii|xi|x|ix|viii|eleven|twelve)(?:st|nd|rd|th)?\b/i,
    (m) => {
      const v = (m[1] ?? '').toLowerCase();
      const n = ROMAN[v] ?? WORDS[v] ?? Number(v);
      return Number.isInteger(n) && n >= 1 && n <= 12 ? n : null;
    },
  ],
  [/\beleventh\b/i, () => 11],
  [/\btwelfth\b/i, () => 12],
];

/** Every way the bank (or a school) may write a class name, lower case. */
export function classNamesFor(n: number): string[] {
  const roman = Object.entries(ROMAN).find(([, v]) => v === n)?.[0];
  const names = [
    `class ${n}`,
    `${n}`,
    `${n}th`,
    `std ${n}`,
    `standard ${n}`,
    `grade ${n}`,
    ...(roman ? [roman, `class ${roman}`, `std ${roman}`] : []),
  ];
  if (n === 11) names.push('plus 1', 'plus one', '+1', '+ 1', 'first year pu', '1st puc', 'i puc');
  if (n === 12)
    names.push('plus 2', 'plus two', '+2', '+ 2', 'second year pu', '2nd puc', 'ii puc');
  return names;
}

/** Finds a class in free text: its number and the words that named it. */
export function findClass(text: string): { n: number; phrase: string } | null {
  for (const [re, toN] of CLASS_PATTERNS) {
    const m = re.exec(text);
    if (!m) continue;
    const n = toN(m);
    if (n !== null) return { n, phrase: m[0] };
  }
  return null;
}

/** Subjects the bank names differently from how teachers say them. */
const SUBJECTS: [RegExp, string[]][] = [
  [/\b(biology|bio)\b/i, ['botany', 'zoology', 'biology']],
  [/\b(maths?|mathematics)\b/i, ['math']],
  [/\b(physics|phy)\b/i, ['physics']],
  [/\b(chemistry|chem)\b/i, ['chemistry']],
  [/\b(botany|plant)\b/i, ['botany']],
  [/\b(zoology|animal)\b/i, ['zoology']],
];

/** Finds a subject in free text: the names to look for and the words that named it. */
export function findSubject(text: string): { names: string[]; phrase: string } | null {
  for (const [re, names] of SUBJECTS) {
    const m = re.exec(text);
    if (m) return { names, phrase: m[0] };
  }
  return null;
}

const STOP = new Set(
  'a an and the of for in on to from with chapter chapters class std standard grade subject questions question paper test quiz all any some me my please make give list show'.split(
    ' ',
  ),
);

/** What a free-text query asks for: a class, a subject and leftover words for the chapter name. */
export function parseQuery(text: string) {
  let rest = ` ${text} `;
  const klass = findClass(rest);
  if (klass) rest = rest.replace(klass.phrase, ' ');
  const subject = findSubject(rest);
  if (subject) rest = rest.replace(subject.phrase, ' ');
  const words = rest
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP.has(w))
    .slice(0, 6);
  return { klass, subject, words };
}

export const likeText = (text: string) => `%${text.replace(/[%_]/g, ' ').trim()}%`;

const any = (parts: RawBuilder<unknown>[]) => sql<SqlBool>`(${sql.join(parts, sql` or `)})`;
const likeCol = (col: string, pattern: string) => sql`${sql.ref(col)} like ${pattern}`;

/** A filter on the chapter's class (c.class_name): the class's every alias, or the text as typed. */
export function classFilter(text: string) {
  const klass = findClass(text);
  if (!klass) return any([likeCol('c.class_name', likeText(text))]);
  const names = classNamesFor(klass.n);
  const parts = [
    sql`lower(trim(${sql.ref('c.class_name')})) in (${sql.join(names)})`,
    likeCol('c.class_name', `class ${klass.n} %`),
  ];
  // "Class 11 (Plus 1)", "Plus 1 Science"...
  if (klass.n >= 11) {
    parts.push(likeCol('c.class_name', `%plus ${klass.n - 10}`));
    parts.push(likeCol('c.class_name', `plus ${klass.n - 10} %`));
  }
  return any(parts);
}

/** A filter on the chapter's subject (c.subject_name): Biology is Botany or Zoology, and so on. */
export function subjectFilter(text: string) {
  const names = findSubject(text)?.names ?? [text.trim()];
  return any(names.map((n) => likeCol('c.subject_name', likeText(n))));
}

/** One query word: in the chapter name, the subject or the class. */
export function wordFilter(word: string) {
  const pattern = likeText(word);
  return any(['c.name', 'c.subject_name', 'c.class_name'].map((col) => likeCol(col, pattern)));
}
