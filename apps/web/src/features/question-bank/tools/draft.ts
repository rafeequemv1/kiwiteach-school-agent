/** A question read from an import file, before it is checked. Every field is as written. */
export interface Draft {
  /** Where it came from: a spreadsheet row, or the question's number in a document. */
  line: string;
  questionText: string;
  options: string[];
  /** "B", "2", "(b)" or the option's text. */
  answer: string;
  explanation: string;
  difficulty: string;
  type: string;
  topic: string;
  chapter: string;
  source: string;
  figureUrl: string;
}

export function emptyDraft(line: string): Draft {
  return {
    line,
    questionText: '',
    options: [],
    answer: '',
    explanation: '',
    difficulty: '',
    type: '',
    topic: '',
    chapter: '',
    source: '',
    figureUrl: '',
  };
}
