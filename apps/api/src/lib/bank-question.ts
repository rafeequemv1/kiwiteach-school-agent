import { type QuestionKind, questionKind } from '@kiwiteach/shared';

/** The question bank columns the API sends, and how a row becomes a BankQuestion. */
export const QUESTION_COLUMNS = [
  'q.id',
  'q.chapter_id',
  'q.question_type',
  'q.difficulty',
  'q.question_text',
  'q.options',
  'q.correct_index',
  'q.explanation',
  'q.topic_tag',
  'q.figure_url',
  'q.stem_image_urls',
  'q.option_image_urls',
  'q.figure_layout',
  'q.column_a',
  'q.column_b',
  'q.created_at',
] as const;

export interface QuestionRow {
  id: string;
  chapter_id: string | null;
  question_type: string | null;
  difficulty: string | null;
  question_text: string;
  options: string | null;
  correct_index: number | null;
  explanation: string | null;
  topic_tag: string | null;
  figure_url: string | null;
  stem_image_urls: string;
  option_image_urls: string;
  figure_layout: string;
  column_a: string | null;
  column_b: string | null;
}

const json = <T>(text: string | null, fallback: T): T => {
  if (text === null) return fallback;
  try {
    return (JSON.parse(text) as T | null) ?? fallback;
  } catch {
    return fallback;
  }
};

const strings = (value: unknown): string[] | null =>
  Array.isArray(value) ? value.map((v) => (typeof v === 'string' ? v : String(v ?? ''))) : null;

const imageMap = (value: unknown): Record<string, string> => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter((e): e is [string, string] => typeof e[1] === 'string'),
  );
};

export function toBankQuestion(q: QuestionRow) {
  return {
    id: q.id,
    chapterId: q.chapter_id ?? '',
    kind: questionKind(q.question_type) satisfies QuestionKind,
    difficulty: q.difficulty,
    questionText: q.question_text,
    options: strings(json(q.options, [])) ?? [],
    correctIndex: q.correct_index,
    explanation: q.explanation,
    topicTag: q.topic_tag,
    figureUrl: q.figure_url,
    stemImageUrls: imageMap(json(q.stem_image_urls, {})),
    optionImageUrls: imageMap(json(q.option_image_urls, {})),
    figureLayout: q.figure_layout,
    columnA: strings(json(q.column_a, null)),
    columnB: strings(json(q.column_b, null)),
  };
}
