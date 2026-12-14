/** Strings for Admin > Question store: exams and the JSON import (decision 0028). */
export const enQuestionStore = {
  'admin.tab.question-store': 'Question store',
  'adminNav.about.question-store': 'Exams, papers and uploading questions as JSON',
  'qstore.title': 'Question store',
  'qstore.hint':
    'Every question of every exam lives here: past-year papers and KiwiTeach’s own questions.',
  'qstore.exams': 'Exams',
  'qstore.exam': 'Exam',
  'qstore.slug': 'Slug',
  'qstore.papers': 'Papers',
  'qstore.questions': 'Questions',
  'qstore.empty':
    'There are no questions yet. Upload a JSON file to add a past-year paper or a set of questions for an exam’s chapters.',
  'qstore.upload': 'Upload JSON',
  'qstore.uploading': 'Uploading…',
  'qstore.result': 'Upload',
  'qstore.format':
    'A file is {"exam": "neet", "source": "kiwiteach", "questions": [...]}. Add "paper": {"year": 2025} for a past-year paper (source "pyq"); leave it out for KiwiTeach or AI questions, each with the "chapter" of the exam’s syllabus. Sending the same file again changes nothing.',
  'qstore.file': 'File: {name}',
  'qstore.progress': 'Sent {done} of {total} questions…',
  'qstore.badJson': 'That file is not valid JSON.',
  'qstore.created': 'Created',
  'qstore.updated': 'Updated',
  'qstore.unchanged': 'Unchanged',
  'qstore.reused': 'Reused',
  'qstore.drafts': 'Drafts',
  'qstore.renderErrors': 'Render errors',
  'qstore.allGood': 'Every question was saved as verified.',
  'qstore.number': 'Question {n}',
  'qstore.sameAs': 'same as {id}',
  'qstore.outcome.created': 'created',
  'qstore.outcome.updated': 'updated',
  'qstore.outcome.unchanged': 'unchanged',
  'qstore.outcome.reused': 'reused',
  'bank.storeEmpty':
    'No questions yet: KiwiTeach is adding a fresh question bank. Chapters stay listed and fill up as questions are added.',
} as const;
