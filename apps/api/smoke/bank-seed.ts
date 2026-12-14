// Seed SQL for the smoke run's bank questions: the store starts empty (0096),
// so the smoke run brings its own rows.

/** A bank question (KiwiTeach's, licensed) in the shared store, filed under a smoke chapter for NEET. */
export function bankQuestion(b: {
  id: string;
  chapter: string;
  subject: string;
  at: number;
  stem: string;
  options: string[];
  index: number;
  difficulty: string;
  type?: string;
  explanation?: string;
  topic?: string;
  columns?: { a: string[]; b: string[] };
}): string {
  const q = (v: string | null | undefined) => (v == null ? 'NULL' : `'${v.replace(/'/g, "''")}'`);
  const id = q(`00000000-0000-4000-8000-000000000${b.id}`);
  const options = b.options.map((text, i) => ({ label: String.fromCharCode(65 + i), text }));
  return `INSERT INTO questions (id, exam_id, subject, chapter_id, topic, stem, options, answer, explanation,
  question_type, difficulty, match_columns, source, status, created_at)
  SELECT ${id}, id, ${q(b.subject)}, '00000000-0000-4000-8000-000000000${b.chapter}', ${q(b.topic)},
    ${q(b.stem)}, ${q(JSON.stringify(options))}, ${q(JSON.stringify({ index: b.index }))}, ${q(b.explanation)},
    ${q(b.type ?? 'mcq_single')}, ${q(b.difficulty)}, ${q(b.columns ? JSON.stringify(b.columns) : null)},
    'kiwiteach', 'verified', ${1767225600 + b.at} FROM exams WHERE slug = 'neet';
INSERT INTO question_exams (question_id, exam_id) SELECT ${id}, id FROM exams WHERE slug = 'neet';`;
}

/** The question bank check's chapter: a short answer with maths, and a matching table. */
export const CHEMISTRY_QUESTIONS = `${bankQuestion({
  id: '310',
  chapter: '301',
  subject: 'chemistry',
  at: 1,
  stem: 'Water is $\\ce{H2O}$; its molar mass is about $18\\,\\text{g mol}^{-1}$.',
  options: ['16', '18', '20', '22'],
  index: 1,
  difficulty: 'easy',
  explanation: 'Sum: $2(1) + 16 = 18$.',
})}
${bankQuestion({
  id: '311',
  chapter: '301',
  subject: 'chemistry',
  at: 2,
  stem: 'Match List I with List II.',
  options: ['A-1, B-2', 'A-2, B-1', 'A-1, B-1', 'A-2, B-2'],
  index: 0,
  difficulty: 'hard',
  type: 'match',
  columns: { a: ['$\\ce{NaCl}$', '$\\ce{CO2}$'], b: ['Ionic', 'Covalent'] },
})}`;

/** The practice chapter's three questions. */
export const PRACTICE_QUESTIONS = `${[0, 1, 2]
  .map((i) =>
    bankQuestion({
      id: `32${i}`,
      chapter: '302',
      subject: 'physics',
      at: i + 3,
      stem: `Practice question ${i + 1}`,
      options: ['one', 'two', 'three', 'four'],
      index: i % 4,
      difficulty: 'easy',
      explanation: 'Because.',
      topic: 'Motion',
    }),
  )
  .join('\n')}`;
