/** Files in the AI chat, questions drafted from them, and background admin jobs. Spread into en.ts. */
export const enAgentFiles = {
  'agentFiles.attach': 'Attach a file',
  'agentFiles.attachHint':
    'A PDF, a photo of a page or worksheet, a Word, CSV or text file (up to 15 MB)',
  'agentFiles.list': 'Attached files',
  'agentFiles.reading': 'Reading…',
  'agentFiles.failed': 'Not read',
  'agentFiles.unreadable': 'No text could be read from this file.',
  'agentFiles.remove': 'Remove {name}',
  'agentFiles.approval':
    'Save {count} questions as your school’s own questions and make the class test “{name}”.',
  'agentFiles.showDraft': 'Show in Paper',
  'agentFiles.draftInfo': '{count} questions drafted from {file}',
  'agentFiles.aFile': 'a file',
  'agentFiles.draftHint':
    'A draft: nothing is saved yet. Check the questions, then approve the card in the chat to save them as a class test.',
  'agentFiles.draftGone': 'That draft no longer exists.',
  'agentFiles.draftList': 'Drafted questions',
  'agentTool.draft_questions_from_file': 'Writing questions from the file',
  'agentTool.save_questions_as_test': 'Preparing to save the questions',
  'error.file_type':
    'Attach a PDF, a photo (PNG, JPEG or WebP), a Word file (.docx or .doc), a CSV or a text file.',
  'error.file_too_large': 'Files can be at most 15 MB. Try a smaller copy.',
  'error.file_empty': 'The file is empty.',
  'error.file_not_found': 'That file no longer exists.',
  'error.file_unreadable': 'No text could be read from that file.',
  'error.file_upload_limit': 'You have attached many files recently. Please try again later.',
  'error.draft_empty': 'That draft has no usable questions.',
  'error.own_question_fixed':
    'Your school’s own questions have no others to swap with. Remove it instead.',
  'error.demo_no_files': 'Attaching files is not part of the demo.',
  'error.job_failed': 'The background job stopped after an error. Start it again to retry.',
} as const;
