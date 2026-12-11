/** Exam retakes and integrity, student practice, the syllabus and report cards. */
export const enPractice = {
  // Online exam rules (teacher)
  'exams.rules': 'Exam rules',
  'exams.retakes': 'Allow retakes',
  'exams.retakesHint':
    'Off: one official attempt. On: students may try again while the test is open.',
  'exams.maxAttempts': 'Attempts allowed',
  'exams.fullscreen': 'Require fullscreen',
  'exams.fullscreenHint': 'Students write in fullscreen; leaving it is recorded. Phones skip this.',
  'exams.autoSubmit': 'Auto-submit after violations',
  'exams.autoSubmitHint':
    'Leaving fullscreen, switching tabs or copy/paste count as violations. All are recorded either way.',
  'exams.violationLimit': 'Submit after',
  'exams.autoSubmitted': 'Auto-submitted',
  'exams.attemptN': 'Attempt {n}',
  'exams.col.attempt': 'Attempt',
  'exams.col.best': 'Best',
  'exams.col.latest': 'Latest',
  'exams.col.integrity': 'Integrity',
  'exams.integrityHint': 'Fullscreen exits / tab or window switches / copy or paste',
  'exams.integrityDetail':
    '{fullscreen} fullscreen exits, {tabs} tab or window switches, {clipboard} copy or paste',
  'exams.rulesLine': 'Up to {n} attempts',
  'exams.fullscreenLine': 'Fullscreen required',
  'exams.violationLine': 'Auto-submit after {n} violations',
  // Online test (student)
  'take.attempts': 'Your attempts ({used} of {max})',
  'take.best': 'Best',
  'take.retake': 'Retake test',
  'take.retakesAllowed': 'You may take this test up to {n} times; your best score counts.',
  'take.fullscreenRule': 'This test runs in fullscreen. Leaving it is recorded.',
  'take.violationRule':
    'After {n} violations (leaving fullscreen, switching tabs, copy or paste) your test is submitted.',
  'take.fullscreenStart': 'This test runs in fullscreen.',
  'take.fullscreenAgain': 'You left fullscreen. Your teacher will see this.',
  'take.fullscreenWhy': 'Go to fullscreen to continue. Your timer keeps running.',
  'take.fullscreenEnter': 'Enter fullscreen',
  'take.fullscreenFailed':
    'Your browser did not allow fullscreen. Try again, or use another browser.',
  'take.integrityNoted': 'Leaving the test is recorded ({n} so far). Stay on this page.',
  'take.integrityLimit':
    'Leaving the test is recorded: {n} of {limit}. At {limit} your test is submitted.',
  'take.integritySubmitted': 'Too many violations: your test has been submitted.',
} as const;
