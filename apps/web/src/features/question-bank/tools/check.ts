import {
  DIFFICULTIES,
  IMPORT_MAX_BYTES,
  IMPORT_MAX_ROWS,
  type ImportRow,
  ImportType,
  stemHash,
} from '@kiwiteach/shared';
import { csvLine } from './csv';
import { type Draft, emptyDraft } from './draft';

/**
 * Turning import files into questions to commit: reading a spreadsheet by its
 * header row, checking each question before anything is saved (the preview),
 * and splitting the good ones into requests the API accepts.
 */

type Column = keyof Omit<Draft, 'line' | 'options'> | 'a' | 'b' | 'c' | 'd' | 'e' | 'f';

export const TEMPLATE_HEADER = [
  'question',
  'option_a',
  'option_b',
  'option_c',
  'option_d',
  'correct',
  'explanation',
  'difficulty',
  'type',
  'topic',
  'chapter',
  'source',
  'figure_url',
];

const HEADERS: [Column, RegExp][] = [
  ['questionText', /^(question(_?text)?|stem|q)$/],
  ['a', /^(option_?a|option_?1|a|choice_?a)$/],
  ['b', /^(option_?b|option_?2|b|choice_?b)$/],
  ['c', /^(option_?c|option_?3|c|choice_?c)$/],
  ['d', /^(option_?d|option_?4|d|choice_?d)$/],
  ['e', /^(option_?e|option_?5|e)$/],
  ['f', /^(option_?f|option_?6|f)$/],
  ['answer', /^(correct(_?(answer|option|index))?|answer|key|ans)$/],
  ['explanation', /^(explanation|solution|sol)$/],
  ['difficulty', /^(difficulty|level)$/],
  ['type', /^(type|question_?type|kind)$/],
  ['topic', /^(topic|topic_?tag)$/],
  ['chapter', /^(chapter|chapter_?name)$/],
  ['source', /^(source|year|year_?source|exam)$/],
  ['figureUrl', /^(figure(_?url)?|image(_?url)?)$/],
];

const key = (cell: string) =>
  cell
    .trim()
    .toLowerCase()
    .replace(/[\s/-]+/g, '_');

/** Drafts from spreadsheet rows; the first row must name the columns. */
export function draftsFromTable(rows: readonly string[][]): Draft[] {
  const [header, ...body] = rows;
  if (!header) return [];
  const columns = header.map((h) => HEADERS.find(([, re]) => re.test(key(h)))?.[0] ?? null);
  if (!columns.includes('questionText')) return [];
  return body.map((cells, i) => {
    const draft = emptyDraft(`${i + 2}`);
    const options: string[] = [];
    cells.forEach((raw, c) => {
      const col = columns[c];
      const cell = raw.trim();
      if (!col) return;
      const option = 'abcdef'.indexOf(col);
      if (col.length === 1) options[option] = cell;
      else draft[col as keyof Omit<Draft, 'line' | 'options'>] = cell;
    });
    draft.options = Array.from(options, (o) => o ?? '');
    while (draft.options.length > 0 && draft.options.at(-1) === '') draft.options.pop();
    return draft;
  });
}

export function templateCsv(): string {
  const example = [
    'What is the SI unit of force? Use $F = ma$.',
    'Joule',
    'Newton',
    'Watt',
    'Pascal',
    'B',
    'Force is mass times acceleration: $\\text{kg m s}^{-2}$, the newton.',
    'Easy',
    'mcq',
    'Laws of motion',
    '',
    'NEET 2019',
    '',
  ];
  return `${csvLine(TEMPLATE_HEADER)}\n${csvLine(example)}\n`;
}

export type Problem =
  | 'no_question'
  | 'few_options'
  | 'no_answer'
  | 'bad_answer'
  | 'unknown_chapter'
  | 'bad_difficulty'
  | 'bad_type'
  | 'bad_figure'
  | 'duplicate_file'
  | 'duplicate_bank';

export interface ChapterRef {
  id: string;
  name: string;
}

export interface Checked {
  draft: Draft;
  hash: string;
  problems: Problem[];
  /** Set when there are no problems. */
  row: ImportRow | null;
}

const squash = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

/** The answer as an option index: "B", "2", "(b)", or the option's own text. */
export function answerIndex(answer: string, options: readonly string[]): number | null {
  const a = answer
    .trim()
    .replace(/^\((.+)\)$/, '$1')
    .trim();
  if (!a) return null;
  if (/^[A-Fa-f]$/.test(a)) return a.toUpperCase().charCodeAt(0) - 65;
  if (/^[1-6]$/.test(a)) return Number(a) - 1;
  const byText = options.findIndex((o) => squash(o) === squash(a));
  return byText === -1 ? null : byText;
}

/**
 * Every draft with what is wrong with it. `chapters` are the collection's;
 * a draft without a chapter goes to `fallback`. `existing` holds the stem
 * hashes already in the collection.
 */
export function checkDrafts(
  drafts: readonly Draft[],
  chapters: readonly ChapterRef[],
  fallback: string | null,
  existing: ReadonlySet<string>,
): Checked[] {
  const byName = new Map(chapters.map((c) => [squash(c.name), c.id]));
  const seen = new Set<string>();
  return drafts.map((draft) => {
    const problems: Problem[] = [];
    const hash = stemHash(draft.questionText);
    const options = draft.options.filter((o) => o.trim() !== '');
    if (!draft.questionText.trim()) problems.push('no_question');
    if (options.length < 2 || options.length !== draft.options.length) problems.push('few_options');
    const correctIndex = answerIndex(draft.answer, options);
    if (!draft.answer.trim()) problems.push('no_answer');
    else if (correctIndex === null || correctIndex >= options.length) problems.push('bad_answer');
    const chapterId = draft.chapter ? (byName.get(squash(draft.chapter)) ?? null) : fallback;
    if (!chapterId) problems.push('unknown_chapter');
    const difficulty =
      DIFFICULTIES.find((d) => d.toLowerCase() === draft.difficulty.trim().toLowerCase()) ?? null;
    if (draft.difficulty.trim() && !difficulty) problems.push('bad_difficulty');
    const type = ImportType.safeParse(draft.type.trim().toLowerCase() || 'mcq');
    if (!type.success) problems.push('bad_type');
    if (draft.figureUrl && !/^https:\/\/\S+$/.test(draft.figureUrl)) problems.push('bad_figure');
    if (draft.questionText.trim()) {
      if (seen.has(hash)) problems.push('duplicate_file');
      else if (existing.has(hash)) problems.push('duplicate_bank');
      seen.add(hash);
    }
    const row: ImportRow | null =
      problems.length === 0 && chapterId && correctIndex !== null && type.success
        ? {
            chapterId,
            questionText: draft.questionText.trim(),
            options: options.map((o) => o.trim()),
            correctIndex,
            explanation: draft.explanation.trim(),
            difficulty,
            type: type.data,
            topic: draft.topic.trim(),
            source: draft.source.trim(),
            figureUrl: draft.figureUrl.trim() || null,
          }
        : null;
    return { draft, hash, problems, row };
  });
}

/** Rows split into requests: at most IMPORT_MAX_ROWS rows and about IMPORT_MAX_BYTES each. */
export function importChunks<T>(
  rows: readonly T[],
  maxRows = IMPORT_MAX_ROWS,
  maxBytes = IMPORT_MAX_BYTES,
): T[][] {
  const out: T[][] = [];
  let current: T[] = [];
  let bytes = 0;
  for (const row of rows) {
    const size = new TextEncoder().encode(JSON.stringify(row)).length;
    if (current.length > 0 && (current.length >= maxRows || bytes + size > maxBytes)) {
      out.push(current);
      current = [];
      bytes = 0;
    }
    current.push(row);
    bytes += size;
  }
  if (current.length > 0) out.push(current);
  return out;
}

/** The distinct stem hashes of the drafts that have a question. */
export function stemHashes(drafts: readonly Draft[]): string[] {
  return [
    ...new Set(drafts.filter((d) => d.questionText.trim()).map((d) => stemHash(d.questionText))),
  ];
}
