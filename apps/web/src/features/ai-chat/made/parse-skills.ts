/**
 * Readers for the flash cards, lesson plan and descriptive paper blocks
 * (SKILL_FORMATS in apps/api/src/ai/skill-formats.ts). Like the slide and
 * mind-map readers they are lenient: they take the line format the prompt
 * asks for, the old School Agent's JSON shapes, and small variations, and
 * keep what they can read.
 */

import { cleanBlock, stripLinks } from './clean-text';

const clip = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1)}…` : s);
const str = (v: unknown) =>
  typeof v === 'string' ? stripLinks(v).trim() : typeof v === 'number' ? `${v}` : '';

function json(source: string): unknown {
  const s = source.trim();
  if (!s.startsWith('{') && !s.startsWith('[')) return undefined;
  try {
    return JSON.parse(s);
  } catch {
    return undefined;
  }
}

/** "Class: 9 | Subject: Science | Duration: 40 min": the fields, by lower-case name. */
function metaLine(line: string): Record<string, string> | null {
  const out: Record<string, string> = {};
  for (const part of line.split(/\s*[|·•]\s*/)) {
    const m = /^([A-Za-z][A-Za-z ]{1,20}):\s*(.+)$/.exec(part.trim());
    if (m?.[1] && m[2]) out[m[1].trim().toLowerCase()] = m[2].trim();
  }
  return Object.keys(out).length > 0 ? out : null;
}
const minutesOf = (text: string | undefined) => {
  const n = Number.parseInt(text ?? '', 10);
  return Number.isFinite(n) && n > 0 ? n : null;
};

// ---------------------------------------------------------------- flash cards

export interface Flashcard {
  front: string;
  back: string;
  hint: string;
}
export interface FlashcardDeck {
  title: string;
  cards: Flashcard[];
}

const MAX_CARDS = 60;
const CARD_TEXT = 400;

function cardFrom(o: Record<string, unknown>): Flashcard | null {
  const front = str(o.front ?? o.question ?? o.term ?? o.q);
  const back = str(o.back ?? o.answer ?? o.definition ?? o.a);
  if (!front || !back) return null;
  return { front: clip(front, CARD_TEXT), back: clip(back, CARD_TEXT), hint: str(o.hint) };
}

export function parseFlashcards(raw: string): FlashcardDeck {
  const source = cleanBlock(raw);
  const data = json(source);
  if (data !== undefined) {
    const obj = (Array.isArray(data) ? { cards: data } : data) as Record<string, unknown>;
    const raw = Array.isArray(obj.cards) ? (obj.cards as unknown[]) : [];
    const cards = raw
      .map((c) => (c && typeof c === 'object' ? cardFrom(c as Record<string, unknown>) : null))
      .filter((c): c is Flashcard => c !== null);
    return { title: str(obj.title), cards: cards.slice(0, MAX_CARDS) };
  }
  let title = '';
  const cards: Flashcard[] = [];
  let card: Flashcard | null = null;
  let field: keyof Flashcard | null = null;
  const finish = () => {
    if (card?.front && card.back && cards.length < MAX_CARDS) {
      cards.push({
        front: clip(card.front, CARD_TEXT),
        back: clip(card.back, CARD_TEXT),
        hint: card.hint,
      });
    }
    card = null;
    field = null;
  };
  for (const raw of source.replace(/\r/g, '').split('\n')) {
    const line = raw.trim().replace(/^(?:[-*•]|\d+[.)])\s+/, '');
    if (!line) continue;
    const heading = /^#{1,3}\s+(.*)$/.exec(line);
    const tagged = /^(q|question|front|a|answer|back|hint)\s*\d*\s*:\s*(.*)$/i.exec(line);
    const pipe = /^(.+?)\s+(?:\||—|–|=>|->)\s+(.+)$/.exec(line);
    if (heading && !title && cards.length === 0 && !card) {
      title = heading[1]?.trim() ?? '';
    } else if (tagged) {
      const kind = tagged[1]?.toLowerCase() ?? '';
      const text = tagged[2]?.trim() ?? '';
      if (/^(q|question|front)$/.test(kind)) {
        finish();
        card = { front: text, back: '', hint: '' };
        field = 'front';
      } else if (card && /^(a|answer|back)$/.test(kind)) {
        card.back = text;
        field = 'back';
      } else if (card && kind === 'hint') {
        card.hint = text;
        field = 'hint';
      }
    } else if (pipe && !card) {
      card = { front: pipe[1]?.trim() ?? '', back: pipe[2]?.trim() ?? '', hint: '' };
      finish();
    } else if (card && field) {
      card[field] = `${card[field]} ${line}`.trim();
    } else if (!title && cards.length === 0) {
      title = line;
    }
  }
  finish();
  return { title, cards };
}

// ---------------------------------------------------------------- lesson plan

export interface Activity {
  minutes: number | null;
  name: string;
  detail: string;
}
export interface LessonPlan {
  title: string;
  className: string;
  subject: string;
  /** Minutes: as stated, else the activities' sum. */
  duration: number | null;
  objectives: string[];
  materials: string[];
  activities: Activity[];
  assessment: string[];
  homework: string[];
  /** Other sections the model added, in order. */
  extra: { heading: string; items: string[] }[];
}

type LessonList = 'objectives' | 'materials' | 'assessment' | 'homework';
const LESSON_SECTIONS: [RegExp, LessonList | 'activities'][] = [
  [/objective|outcome|goal|aim/i, 'objectives'],
  [/material|resource|prerequisite/i, 'materials'],
  [/activit|procedure|steps|plan|teaching|flow/i, 'activities'],
  [/assess|evaluat|check/i, 'assessment'],
  [/homework|home work|assignment|follow/i, 'homework'],
];
const MAX_ITEMS = 20;

/** "5 min | Warm-up | Ask …", "Warm-up (5 min): Ask …" or "Warm-up: Ask …". */
export function parseActivity(text: string): Activity {
  const lead = /^(\d{1,3})\s*(?:min(?:ute)?s?|m)\b\.?\s*(?:[|:–—-]\s*)?(.*)$/i.exec(text);
  if (lead) {
    const [name = '', ...rest] = (lead[2] ?? '').split(/\s*\|\s*/);
    const split = rest.length > 0 ? null : /^([^:]{1,60}):\s*(.+)$/.exec(name);
    return {
      minutes: minutesOf(lead[1]),
      name: (split?.[1] ?? name).trim(),
      detail: (split ? (split[2] ?? '') : rest.join(' | ')).trim(),
    };
  }
  const named = /^(.{1,60}?)\s*\((\d{1,3})\s*(?:min(?:ute)?s?|m)\)\s*[:–—-]?\s*(.*)$/i.exec(text);
  if (named) {
    return { minutes: minutesOf(named[2]), name: named[1] ?? '', detail: named[3] ?? '' };
  }
  const [name = '', ...rest] = text.split(/\s*\|\s*|:\s+/);
  return { minutes: null, name: name.trim(), detail: rest.join(' ').trim() };
}

export function parseLessonPlan(raw: string): LessonPlan {
  const source = cleanBlock(raw);
  const plan: LessonPlan = {
    title: '',
    className: '',
    subject: '',
    duration: null,
    objectives: [],
    materials: [],
    activities: [],
    assessment: [],
    homework: [],
    extra: [],
  };
  const data = json(source) as Record<string, unknown> | undefined;
  if (data && typeof data === 'object') {
    plan.title = str(data.title);
    plan.duration = minutesOf(str(data.durationMinutes));
    for (const s of Array.isArray(data.sections)
      ? (data.sections as Record<string, unknown>[])
      : []) {
      const heading = str(s?.heading ?? s?.title);
      const body = str(s?.body ?? s?.content)
        .split('\n')
        .map((l) => l.replace(/^[-*•]\s*/, '').trim())
        .filter(Boolean);
      const kind = LESSON_SECTIONS.find(([re]) => re.test(heading))?.[1];
      if (kind === 'activities' || (!kind && s?.durationMinutes)) {
        plan.activities.push({
          minutes: minutesOf(str(s?.durationMinutes)),
          name: heading,
          detail: body.join(' '),
        });
      } else if (kind) plan[kind].push(...body);
      else plan.extra.push({ heading, items: body });
    }
  } else {
    let section: LessonList | 'activities' | { heading: string; items: string[] } | null = null;
    for (const raw of source.replace(/\r/g, '').split('\n')) {
      const line = raw.trim();
      if (!line) continue;
      const h1 = /^#\s+(.*)$/.exec(line);
      const h2 = /^#{2,4}\s+(.*)$/.exec(line) ?? /^\*\*(.+?)\*\*:?$/.exec(line);
      const item = /^(?:[-*•]|\d+[.)])\s+(.*)$/.exec(line)?.[1]?.trim();
      const meta = !item && !h2 ? metaLine(line) : null;
      if (h1 && !plan.title) plan.title = h1[1]?.trim() ?? '';
      else if (h2) {
        const heading = (h2[1] ?? '').replace(/:$/, '').trim();
        const kind = LESSON_SECTIONS.find(([re]) => re.test(heading))?.[1];
        section = kind ?? { heading, items: [] };
        if (typeof section === 'object') plan.extra.push(section);
      } else if (meta && (meta.class || meta.subject || meta.duration || meta.time)) {
        plan.className ||= meta.class ?? meta.grade ?? '';
        plan.subject ||= meta.subject ?? '';
        plan.duration ??= minutesOf(meta.duration ?? meta.time);
      } else if (!section && !plan.title) plan.title = line;
      else if (section === 'activities') plan.activities.push(parseActivity(item ?? line));
      else if (typeof section === 'object' && section) section.items.push(item ?? line);
      else if (section) plan[section].push(item ?? line);
    }
  }
  for (const key of ['objectives', 'materials', 'assessment', 'homework'] as const) {
    plan[key] = plan[key].slice(0, MAX_ITEMS);
  }
  plan.activities = plan.activities.filter((a) => a.name || a.detail).slice(0, 12);
  const sum = plan.activities.reduce((n, a) => n + (a.minutes ?? 0), 0);
  plan.duration ??= sum > 0 ? sum : null;
  return plan;
}

export const lessonPlanEmpty = (p: LessonPlan) =>
  p.objectives.length + p.activities.length + p.materials.length + p.assessment.length === 0;

// ---------------------------------------------------------- descriptive paper

export interface WrittenQuestion {
  n: number;
  marks: number | null;
  text: string;
  /** The marking scheme: points a teacher gives marks for. */
  answer: string;
}
export interface WrittenPaper {
  title: string;
  className: string;
  subject: string;
  time: string;
  sections: { title: string; questions: WrittenQuestion[] }[];
  totalMarks: number;
}

const MAX_QUESTIONS = 60;
/** "1. [2] …", "Q1) …", "Q.3: …", "(4) …", "5. (3 marks) …": number, then marks if given. */
const QUESTION =
  /^(?:q(?:uestion)?\s*\.?\s*)?\(?(\d{1,3})\s*[.):]\s*(?:[([]\s*(\d{1,2}(?:\.5)?)\s*(?:marks?|m)?\s*[)\]](?=\s|$)\s*)?(.*)$/i;
/** Marks at the end: "(3 marks)", "[3]", "[3 M]". */
const TRAILING_MARKS =
  /\s*(?:\(\s*(\d{1,2}(?:\.5)?)\s*(?:marks?|m)\s*\)|\[\s*(\d{1,2}(?:\.5)?)\s*(?:marks?|m)?\s*\])\s*$/i;
/** "Section B: Long answer questions" written without a heading mark. */
const SECTION_LINE = /^section\s+[a-z0-9]{1,3}\s*(?:[:.\-–—].{0,80})?$/i;
/** A line that is only bold ("**Section A**") or starts bold ("**Answer:** …"). */
const unbold = (line: string) =>
  line.replace(/^\*\*([^*]+)\*\*/, '$1').replace(/^__([^_]+)__/, '$1');

export function parseDescriptive(raw: string): WrittenPaper {
  const source = cleanBlock(raw);
  const paper: WrittenPaper = {
    title: '',
    className: '',
    subject: '',
    time: '',
    sections: [],
    totalMarks: 0,
  };
  const data = json(source) as Record<string, unknown> | undefined;
  let count = 0;
  const section = (title: string) => {
    const s = { title, questions: [] as WrittenQuestion[] };
    paper.sections.push(s);
    return s;
  };
  if (data && typeof data === 'object') {
    paper.title = str(data.title);
    const s = section('');
    for (const q of Array.isArray(data.questions)
      ? (data.questions as Record<string, unknown>[])
      : []) {
      const text = str(q?.text)
        .replace(/<[^>]*>/g, ' ')
        .trim();
      if (!text || count >= MAX_QUESTIONS) continue;
      s.questions.push({
        n: ++count,
        marks: Number(q?.marks) || null,
        text,
        answer: str(q?.explanation ?? q?.answer),
      });
    }
  } else {
    let current: ReturnType<typeof section> | null = null;
    let question: WrittenQuestion | null = null;
    let inAnswer = false;
    for (const raw of source.replace(/\r/g, '').split('\n')) {
      const line = unbold(raw.trim()).trim();
      if (!line) continue;
      const h1 = /^#\s+(.*)$/.exec(line);
      const h2 = /^#{2,4}\s+(.*)$/.exec(line) ?? (SECTION_LINE.test(line) ? [line, line] : null);
      const numbered = QUESTION.exec(line);
      // Inside a marking scheme, "1. Definition (1)" is a point, not the next question.
      const q =
        numbered && (!inAnswer || numbered[2] || TRAILING_MARKS.test(numbered[3] ?? ''))
          ? numbered
          : null;
      const ans =
        /^(?:answer|marking(?: scheme)?|scheme|key|model answer|ans)\s*[:.-]\s*(.*)$/i.exec(line);
      const meta = !q && !h2 && !question ? metaLine(line) : null;
      if (h1 && !paper.title) paper.title = h1[1]?.trim() ?? '';
      else if (h2) {
        current = section((h2[1] ?? '').trim());
        question = null;
        inAnswer = false;
      } else if (q && count < MAX_QUESTIONS) {
        let text = (q[3] ?? '').trim();
        let marks = q[2] ? Number(q[2]) : null;
        const tail = TRAILING_MARKS.exec(text);
        if (tail) {
          marks ??= Number(tail[1] ?? tail[2]);
          text = text.slice(0, tail.index).trim();
        }
        current ??= section('');
        question = { n: ++count, marks, text, answer: '' };
        current.questions.push(question);
        inAnswer = false;
      } else if (question && ans) {
        question.answer = (ans[1] ?? '').trim();
        inAnswer = true;
      } else if (question) {
        if (inAnswer) question.answer = `${question.answer}\n${line}`.trim();
        else question.text = `${question.text}\n${line}`.trim();
      } else if (meta && (meta.class || meta.subject || meta.time || meta.duration)) {
        paper.className ||= meta.class ?? '';
        paper.subject ||= meta.subject ?? '';
        paper.time ||= meta.time ?? meta.duration ?? '';
      } else if (!paper.title) paper.title = line;
    }
  }
  paper.sections = paper.sections.filter((s) => s.questions.length > 0);
  paper.totalMarks = paper.sections
    .flatMap((s) => s.questions)
    .reduce((n, q) => n + (q.marks ?? 0), 0);
  return paper;
}
