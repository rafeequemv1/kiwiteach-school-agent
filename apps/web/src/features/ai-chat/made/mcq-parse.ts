/**
 * MCQ papers the assistant writes itself (no question bank, or the teacher
 * asked for AI-written questions): the "mcqpaper" line format the prompt asks
 * for (skill-formats.ts in the API), and, leniently, the free Markdown papers
 * small models write anyway: "1. Which mirror…" then "(A) Plane mirror" lines
 * (or "A." "A)" "a)" or all four on one line), an "Answer: B" line under a
 * question or an answer key at the end. A last question cut off before its
 * options (the answer ran out of room) is left out and counted.
 */

export interface McqQuestion {
  /** The number the paper gave it. */
  n: number;
  text: string;
  options: string[];
  /** 0 for (A); null when the paper gave no answer. */
  answer: number | null;
  explanation: string;
}

export interface McqSection {
  title: string;
  questions: McqQuestion[];
}

export interface McqPaper {
  title: string;
  className: string;
  subject: string;
  time: string;
  marks: string;
  instructions: string[];
  sections: McqSection[];
  /** Questions left out because they were cut off before their options. */
  cut: number;
}

const FENCE_LANGS = new Set(['mcqpaper', 'mcq', 'mcqs', 'quiz']);
const PLAIN = new Set(['', 'text', 'txt', 'plain', 'plaintext', 'markdown', 'md']);

/** Whether a fence language names an MCQ paper ("mcqpaper", "MCQ-paper", "mcq_paper"). */
export function isMcqLang(lang: string): boolean {
  const l = (lang.trim().split(/\s+/)[0] ?? '').toLowerCase().replace(/[\s_-]/g, '');
  return FENCE_LANGS.has(l);
}

/** Markdown emphasis, heading marks and quote marks around a line. */
function clean(line: string): { text: string; heading: boolean; bold: boolean } {
  let s = line.trim().replace(/^>\s*/, '');
  const heading = /^#{1,6}\s/.test(s);
  s = s.replace(/^#{1,6}\s+/, '');
  const bold = /^(\*\*|__).+(\*\*|__):?$/.test(s);
  s = s
    .replace(/\*\*|__/g, '')
    .replace(/^\*(?!\s)(.+)\*$/, '$1')
    .trim();
  return { text: s, heading, bold };
}

const OPTION = /^[-*•]?\s*(?:\(([A-Fa-f])\)|([A-Fa-f])[).:])\s*(.+)$/;
const QUESTION = /^(?:Q(?:uestion)?\s*\.?\s*)?(\d{1,3})\s*[.):]\s*(.+)$/i;
const ANSWER =
  /^(?:correct\s+)?(?:answer|ans)\s*\.?\s*[:\-–]?\s*(?:option\s*)?\(?([A-Fa-f])\)?(?=$|[\s).:,—–-])[).:,]?\s*(?:[—–-]\s*)?(.*)$/i;
const EXPLANATION = /^(?:explanation|reason|solution)\s*[:\-–]\s*(.+)$/i;
const KEY_HEADING = /^(?:answer\s*key|answers|key)\b[^A-Za-z]*$/i;
const KEY_ENTRY = /(?:^|[\s,;])(?:Q\s*)?(\d{1,3})\s*[.):\-–]\s*\(?([A-Fa-f])\)?(?=$|[\s).,;:—–-])/g;
const INSTRUCTIONS = /^(?:general\s+)?instructions?\s*[:\-–]?\s*(.*)$/i;
const SECTION = /^(?:section|part)\s+[A-Z0-9IVX]+\b/i;
const META_KEY =
  /\b(class|grade|subject|time|duration|(?:max(?:imum)?\.?|total|full)\s*marks|marks)\s*[:\-–]/i;
const BULLET = /^[-*•]\s+(.+)$/;
/** "1. (B) 2. (B)", "1-B, 2-C": answer key entries only. */
const KEY_LINE = /^(?:(?:Q\s*)?\d{1,3}\s*[.):\-–]\s*\(?[A-Fa-f]\)?(?:$|[\s,;]+))+$/;

const letter = (l: string) => l.toUpperCase().charCodeAt(0) - 65;

/** Options written on one line: "(A) 5 cm (B) 10 cm (C) 15 cm (D) 20 cm". */
function inlineOptions(text: string): { letter: number; text: string }[] | null {
  const marks = [...text.matchAll(/(?:^|\s)\(([A-Fa-f])\)\s*/g)];
  if (marks.length < 2 || (marks[0]?.index ?? 1) !== 0) return null;
  return marks.map((m, i) => ({
    letter: letter(m[1] ?? 'A'),
    text: text.slice((m.index ?? 0) + m[0].length, marks[i + 1]?.index ?? text.length).trim(),
  }));
}

function optionOf(text: string): { letter: number; text: string } | null {
  const m = OPTION.exec(text);
  if (!m) return null;
  return { letter: letter(m[1] ?? m[2] ?? 'A'), text: (m[3] ?? '').trim() };
}

/** "Class: 10 | Subject: Science | Time: 30 min | Max Marks: 10". */
function readMeta(text: string, paper: McqPaper): boolean {
  if (!META_KEY.test(text)) return false;
  const parts = text.split(/\s*[|;•]\s*|\s{2,}|,\s*(?=[A-Za-z .]+:)/);
  let found = false;
  for (const part of parts) {
    const m = /^\s*([A-Za-z .]+?)\s*[:\-–]\s*(.+)$/.exec(part);
    if (!m) continue;
    const key = (m[1] ?? '').toLowerCase().replace(/[^a-z]/g, '');
    const value = (m[2] ?? '').trim();
    if (key === 'class' || key === 'grade') paper.className = value.replace(/^class\s*/i, '');
    else if (key === 'subject') paper.subject = value;
    else if (key === 'time' || key === 'duration') paper.time = value;
    else if (key.endsWith('marks')) paper.marks = value;
    else continue;
    found = true;
  }
  return found;
}

/** Indexes of numbered lines that start a question: options follow before the next number. */
function questionStarts(lines: string[]): Set<number> {
  const starts = new Set<number>();
  for (let i = 0; i < lines.length; i++) {
    const text = clean(lines[i] ?? '').text;
    if (KEY_HEADING.test(text) && starts.size > 0) break;
    if (!QUESTION.test(text) || ANSWER.test(text) || KEY_LINE.test(text)) continue;
    const m = QUESTION.exec(text);
    if (m && inlineOptions(m[2] ?? '')) {
      starts.add(i);
      continue;
    }
    for (let j = i + 1; j < Math.min(lines.length, i + 12); j++) {
      const next = clean(lines[j] ?? '').text;
      if (optionOf(next) || inlineOptions(next)) {
        starts.add(i);
        break;
      }
      if (QUESTION.test(next) || clean(lines[j] ?? '').heading) break;
    }
    // The last numbered line, cut off before its options, still starts a question.
    if (!starts.has(i) && i > 0 && [...starts].length > 0) {
      const rest = lines.slice(i + 1).filter((l) => l.trim());
      if (rest.length <= 2 && !rest.some((l) => QUESTION.test(clean(l).text))) starts.add(i);
    }
  }
  return starts;
}

/** Reads an MCQ paper; sections without a heading go in one untitled section. */
export function parseMcqPaper(source: string): McqPaper {
  const paper: McqPaper = {
    title: '',
    className: '',
    subject: '',
    time: '',
    marks: '',
    instructions: [],
    sections: [],
    cut: 0,
  };
  const lines = source.replace(/\r/g, '').split('\n');
  const starts = questionStarts(lines);
  const key = new Map<number, { answer: number; explanation: string }>();
  let mode: 'head' | 'instructions' | 'questions' | 'key' = 'head';
  let section: McqSection | null = null;
  let q: McqQuestion | null = null;
  const sectionNow = () => {
    if (!section) {
      section = { title: '', questions: [] };
      paper.sections.push(section);
    }
    return section;
  };

  lines.forEach((raw, i) => {
    const { text, heading, bold } = clean(raw);
    if (!text || /^[-*_=]{3,}$/.test(text) || text.startsWith('```')) return;
    if (starts.has(i)) {
      const m = QUESTION.exec(text);
      mode = 'questions';
      q = { n: Number(m?.[1]), text: '', options: [], answer: null, explanation: '' };
      sectionNow().questions.push(q);
      const inline = inlineOptions(m?.[2] ?? '');
      if (inline) q.options = inline.map((o) => o.text);
      else q.text = (m?.[2] ?? '').trim();
      return;
    }
    if (KEY_HEADING.test(text) && (heading || bold || text.endsWith(':') || mode === 'questions')) {
      mode = 'key';
      return;
    }
    if (mode === 'key') {
      for (const m of text.matchAll(KEY_ENTRY)) {
        const answer = letter(m[2] ?? 'A');
        const tail = text.slice((m.index ?? 0) + m[0].length).replace(/^[\s).:—–-]+/, '');
        key.set(Number(m[1]), { answer, explanation: tail.length > 3 ? tail : '' });
      }
      return;
    }
    const answer = ANSWER.exec(text);
    if (answer && q) {
      const current: McqQuestion = q;
      current.answer = letter(answer[1] ?? 'A');
      if (answer[2]) current.explanation = answer[2].trim();
      return;
    }
    const why = EXPLANATION.exec(text);
    if (why && q) {
      const current: McqQuestion = q;
      current.explanation = [current.explanation, why[1]?.trim()].filter(Boolean).join(' ');
      return;
    }
    if (q && mode === 'questions') {
      const current: McqQuestion = q;
      const inline = inlineOptions(text);
      const option = inline ? null : optionOf(text);
      if (inline) {
        current.options.push(...inline.map((o) => o.text));
        return;
      }
      if (option) {
        current.options.push(option.text);
        return;
      }
      if (current.options.length === 0 && !heading && !SECTION.test(text)) {
        current.text = current.text ? `${current.text}\n${text}` : text;
        return;
      }
    }
    if (readMeta(text, paper)) return;
    const instructions = INSTRUCTIONS.exec(text);
    if (instructions && (heading || bold || mode === 'head' || text.includes(':'))) {
      mode = 'instructions';
      const rest = (instructions[1] ?? '').trim();
      if (rest) paper.instructions.push(rest);
      return;
    }
    if (SECTION.test(text) || ((heading || bold) && (mode !== 'head' || paper.title))) {
      if (!paper.title && mode === 'head' && !SECTION.test(text)) {
        paper.title = text;
        return;
      }
      mode = 'questions';
      q = null;
      section = { title: text.replace(/:$/, ''), questions: [] };
      paper.sections.push(section);
      return;
    }
    if (mode === 'head' && !paper.title && (heading || bold)) {
      paper.title = text;
      return;
    }
    if (mode === 'instructions') {
      const item = BULLET.exec(text)?.[1] ?? QUESTION.exec(text)?.[2] ?? text;
      paper.instructions.push(item.trim());
    }
  });

  for (const s of paper.sections) {
    for (const question of s.questions) {
      const k = key.get(question.n);
      if (k && question.answer === null) question.answer = k.answer;
      if (k?.explanation && !question.explanation) question.explanation = k.explanation;
      if (question.answer !== null && question.answer >= question.options.length) {
        question.answer = null;
      }
    }
  }
  const all = paper.sections.flatMap((s) => s.questions);
  const usual = Math.max(2, Math.min(4, mostCommon(all.map((x) => x.options.length))));
  const last = all.at(-1);
  for (const s of paper.sections) {
    s.questions = s.questions.filter((x) => {
      const keep = x === last ? x.options.length >= usual && x.text !== '' : x.options.length >= 2;
      if (!keep) paper.cut++;
      return keep;
    });
  }
  paper.sections = paper.sections.filter((s) => s.questions.length > 0);
  return paper;
}

function mostCommon(values: number[]): number {
  const counts = new Map<number, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  let best = 4;
  let most = 0;
  for (const [v, n] of counts) if (n > most || (n === most && v > best)) [best, most] = [v, n];
  return best;
}

export const questionCount = (paper: McqPaper) =>
  paper.sections.reduce((n, s) => n + s.questions.length, 0);

/** Whether text reads as an MCQ paper: three or more questions, each with three or more options. */
export function looksLikeMcqPaper(text: string): boolean {
  if (!/(?:^|\n)\s*[-*•]?\s*(?:\([A-Da-d]\)|[A-Da-d][).:])/.test(text)) return false;
  const paper = parseMcqPaper(text);
  return (
    paper.sections.flatMap((s) => s.questions).filter((q) => q.options.length >= 3).length >= 3
  );
}

export interface FoundPaper {
  /** Text before the paper (the assistant's opening sentence). */
  before: string;
  source: string;
  /** Text after it. */
  after: string;
}

/**
 * The MCQ paper in an answer: a fenced "mcqpaper" block, a plain fenced block
 * shaped like one, or (when the model ignored the format) the answer's own
 * Markdown, from its first heading to its last option, answer or key line.
 */
export function findMcqPaper(answer: string): FoundPaper | null {
  const fence = /```([^\n`]*)\n([\s\S]*?)(?:```|$)/g;
  let fenced = false;
  for (const m of answer.matchAll(fence)) {
    fenced = true;
    const lang = m[1] ?? '';
    const body = m[2] ?? '';
    const named = isMcqLang(lang);
    if (named || (PLAIN.has(lang.trim().toLowerCase()) && looksLikeMcqPaper(body))) {
      const at = m.index ?? 0;
      return {
        before: answer.slice(0, at).trim(),
        source: body,
        after: answer.slice(at + m[0].length).trim(),
      };
    }
  }
  if (fenced || !looksLikeMcqPaper(answer)) return null;
  const lines = answer.split('\n');
  const starts = questionStarts(lines);
  const first = Math.min(...starts);
  let start = first;
  for (let i = first - 1; i >= 0; i--) {
    const { text, heading, bold } = clean(lines[i] ?? '');
    if (heading || bold || META_KEY.test(text) || INSTRUCTIONS.test(text)) start = i;
  }
  let end = lines.length;
  while (end > first + 1) {
    const { text } = clean(lines[end - 1] ?? '');
    const paperLine =
      !text ||
      optionOf(text) ||
      ANSWER.test(text) ||
      EXPLANATION.test(text) ||
      KEY_HEADING.test(text) ||
      /^(?:Q\s*)?\d{1,3}\s*[.):\-–]\s*\(?[A-Fa-f]\)?/.test(text) ||
      starts.has(end - 1);
    if (paperLine) break;
    end--;
  }
  return {
    before: lines.slice(0, start).join('\n').trim(),
    source: lines.slice(start, end).join('\n'),
    after: lines.slice(end).join('\n').trim(),
  };
}

/** The newest MCQ paper in the chat's answers. */
export function latestMcqPaper(answers: string[]): string | null {
  for (let i = answers.length - 1; i >= 0; i--) {
    const found = findMcqPaper(answers[i] ?? '');
    if (found) return found.source;
  }
  return null;
}
