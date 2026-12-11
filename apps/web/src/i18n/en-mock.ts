/** Mock tests in the app. Spread into en.ts. */
export const enMock = {
  'mock.intro':
    'Full-length practice tests with a timer. After you submit, see your score, each subject and every answer explained.',
  'mock.none': 'No mock tests are open yet. Check back soon.',
  'mock.meta': '{questions} questions · {minutes} min · +{right} / {wrong}',
  'mock.last': 'Last score: {score} / {max}',
  'mock.start': 'Start test',
  'mock.again': 'Take again',
  'mock.history': 'Your attempts',
  'mock.historyRow': '{score} / {max} · {date}',
  'mock.back': 'Back to mock tests',
  'mock.took': 'Time taken: {time}',
  'mock.subject': 'Subject',
  'mock.right': 'Right',
  'mock.wrong': 'Wrong',
  'mock.blank': 'Not answered',
  'mock.show': 'Show questions',
  'mock.filter.all': 'All',
  'mock.filter.wrong': 'Wrong only',
  'mock.filter.blank': 'Not answered',
  'error.test_not_available': 'This test is not available.',
  'error.mock_attempt_not_found': 'We could not find that attempt.',
} as const;
