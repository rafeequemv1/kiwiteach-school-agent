import { normalizeOptionImageUrls } from '@kiwiteach/questions/option-images';
import type { Scoring } from '@kiwiteach/questions/scoring';
import type { Question, QuestionType } from '../../features/quiz/types';

export type PyqRow = {
  id: string;
  question_text: string;
  options: unknown;
  option_image_urls?: Record<string, string> | null;
  choice_a: string | null;
  choice_b: string | null;
  choice_c: string | null;
  choice_d: string | null;
  correct_answer: string | null;
  correct_index: number | null;
  explanation: string | null;
  question_type: string | null;
  question_format: string | null;
  difficulty: string | null;
  subject_name: string | null;
  chapter_name: string | null;
  topic_tag: string | null;
  year: number | null;
  paper_code: string | null;
  image_url: string | null;
  stem_image_urls?: Record<string, string> | null;
  column_a?: string[] | null;
  column_b?: string[] | null;
  source_figure_url: string | null;
  /** Papers with their own marking (JEE Advanced); others are +4 / −1. */
  scoring?: Scoring;
  table?: { head: string[]; rows: string[][]; after?: string };
  explanation_figure?: { url: string; note?: string };
  metadata: Record<string, unknown> | null;
};

function hasOptionPictures(row: PyqRow): boolean {
  return Object.keys(normalizeOptionImageUrls(row.option_image_urls)).length > 0;
}

function getOptions(row: PyqRow): string[] {
  // Picture options have no text: keep every place, or the correct index would point elsewhere.
  if (Array.isArray(row.options) && hasOptionPictures(row)) {
    return row.options.map((x) => String(x ?? '').trim());
  }

  if (Array.isArray(row.options)) {
    const fromJson = row.options.map((x) => String(x ?? '').trim()).filter(Boolean);
    if (fromJson.length >= 2) return fromJson;
  }

  return [row.choice_a, row.choice_b, row.choice_c, row.choice_d]
    .map((x) => String(x ?? '').trim())
    .filter(Boolean);
}

function answerIndex(row: PyqRow, optionCount: number): number {
  if (
    typeof row.correct_index === 'number' &&
    row.correct_index >= 0 &&
    row.correct_index < optionCount
  ) {
    return row.correct_index;
  }

  const answer = String(row.correct_answer ?? '')
    .trim()
    .toUpperCase();
  const byLetter: Record<string, number> = { A: 0, B: 1, C: 2, D: 3 };
  if (answer in byLetter && byLetter[answer] < optionCount) return byLetter[answer];
  return 0;
}

function sourceQuestionNumber(row: PyqRow): string {
  const raw = row.metadata?.source_question_number;
  return raw == null ? '' : String(raw).trim();
}

function paperPart(row: PyqRow): string {
  const raw = row.metadata?.paper_part;
  return raw == null ? '' : String(raw).trim();
}

/** One paper of a year (most years have one; a cancelled exam and its re-exam make two). */
export type PyqPaper = { key: string; label: string; note: string | null; rows: PyqRow[] };

function formatExamDate(raw: unknown): string | null {
  if (typeof raw !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
  const date = new Date(`${raw}T00:00:00Z`);
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/** A year's rows split into papers by booklet code, keeping the order the server sent (latest exam first). */
export function splitByPaper(rows: PyqRow[]): PyqPaper[] {
  const papers = new Map<string, PyqPaper>();
  for (const row of rows) {
    const key = String(row.paper_code || '');
    let paper = papers.get(key);
    if (!paper) {
      const date = formatExamDate(row.metadata?.exam_date);
      const note = row.metadata?.paper_note;
      // JEE Main papers are named by date and shift already ("2 April 2026, Shift 1", "…, Shift 1, B.Arch").
      const named = /, shift \d(, B\..+)?$/i.test(key);
      const label = [
        date && !named ? `Exam of ${date}` : null,
        key ? (named || /^paper /i.test(key) ? key : `code ${key}`) : null,
      ]
        .filter(Boolean)
        .join(', ');
      paper = {
        key,
        label: label ? label.charAt(0).toUpperCase() + label.slice(1) : 'Paper',
        note: typeof note === 'string' && note.trim() ? note.trim() : null,
        rows: [],
      };
      papers.set(key, paper);
    }
    paper.rows.push(row);
  }
  return [...papers.values()];
}

export function sortRowsInPaperOrder(rows: PyqRow[]): PyqRow[] {
  return [...rows].sort((a, b) => {
    const paper = String(a.paper_code || '').localeCompare(String(b.paper_code || ''), undefined, {
      numeric: true,
      sensitivity: 'base',
    });
    if (paper !== 0) return paper;

    const part = paperPart(a).localeCompare(paperPart(b), undefined, {
      numeric: true,
      sensitivity: 'base',
    });
    if (part !== 0) return part;

    const qa = sourceQuestionNumber(a);
    const qb = sourceQuestionNumber(b);
    if (qa || qb) {
      return qa.localeCompare(qb, undefined, { numeric: true, sensitivity: 'base' });
    }

    return String(a.id).localeCompare(String(b.id));
  });
}

export function pyqRowToQuestion(row: PyqRow): Question | null {
  const options = getOptions(row);
  // A typed number or a matching grid has no options.
  if (options.length < 2 && !row.scoring) return null;

  const difficultyRaw = (row.difficulty || 'medium').toLowerCase();
  const difficulty: 'Easy' | 'Medium' | 'Hard' =
    difficultyRaw === 'easy' ? 'Easy' : difficultyRaw === 'hard' ? 'Hard' : 'Medium';

  const questionTypeRaw = (row.question_type || 'mcq').toLowerCase();
  const type: QuestionType = questionTypeRaw === 'reasoning' ? 'reasoning' : 'mcq';
  const label = sourceQuestionNumber(row);
  const text = label ? `${label}. ${row.question_text}` : row.question_text;

  return {
    id: row.id,
    type,
    text,
    options,
    optionImageUrls: row.option_image_urls || undefined,
    stemImageUrls: row.stem_image_urls || undefined,
    columnA: row.column_a || undefined,
    columnB: row.column_b || undefined,
    correctIndex: row.scoring ? (row.correct_index ?? -1) : answerIndex(row, options.length),
    scoring: row.scoring,
    table: row.table,
    explanationFigure: row.explanation_figure,
    explanation: row.explanation || '',
    difficulty,
    figureDataUrl: row.image_url || undefined,
    figure_url: row.image_url || undefined,
    sourceFigureDataUrl: row.source_figure_url || undefined,
    source_figure_url: row.source_figure_url || undefined,
    sourceChapterName: row.chapter_name || undefined,
    sourceSubjectName: row.subject_name || undefined,
    topic_tag: row.topic_tag || undefined,
    syllabusNote: SYLLABUS_NOTES[String(row.metadata?.syllabus_change ?? '')],
  };
}

/** Labels for questions from chapters no longer in the syllabus (metadata.syllabus_change). */
const SYLLABUS_NOTES: Record<string, string> = {
  removed_2024: 'Removed from NEET syllabus in 2024',
  outside_ncert: 'Not in current NCERT book',
};
