import type { EvalCase } from './cases';

/**
 * Prompts that ask the agent to do something in the app: make, change,
 * cancel, delete, add students, read one exam's results, report a question.
 * Spread into CASES.
 */

const TESTS = {
  tests: [
    {
      testId: '9f0c2b11-3333-4d5e-8f60-000000000002',
      name: 'Optics Unit Test',
      questions: 25,
      updated: 'Thu 10 Dec 2026, 09:00 IST',
    },
    {
      testId: '9f0c2b11-3333-4d5e-8f60-000000000003',
      name: 'Chemical Bonding Quiz',
      questions: 15,
      updated: 'Wed 9 Dec 2026, 09:00 IST',
    },
  ],
  more: false,
};
const CLASSES = {
  classes: [
    { classId: '7b1e9a10-2222-4c1d-8e2f-000000000009', name: '9A', students: 42, joined: 39 },
    { classId: '7b1e9a10-2222-4c1d-8e2f-000000000010', name: '10 A', students: 40, joined: 40 },
  ],
  more: false,
};
const EXAMS = {
  exams: [
    {
      examId: '5a2d7c33-4444-4e6f-9a71-000000000001',
      name: 'Optics Unit Test',
      code: 'K7M2P9Q4RT',
      opens: 'Fri 11 Dec 2026, 10:00 IST',
      closes: 'Fri 11 Dec 2026, 11:30 IST',
      state: 'closed',
      durationMinutes: 60,
      questions: 25,
      classes: ['9A'],
      started: 38,
      submitted: 37,
    },
  ],
  more: false,
};
const CALENDAR = {
  days: 14,
  today: '2026-12-12',
  classTests: [
    {
      testId: '9f0c2b11-3333-4d5e-8f60-000000000002',
      name: 'Optics Unit Test',
      date: '2026-12-13',
      status: 'scheduled',
    },
  ],
  exams: [],
  more: false,
};

export const ACTION_CASES: EvalCase[] = [
  { id: 'make-sample-paper', prompt: 'make a sample test paper', tool: ['list_chapters'] },
  {
    id: 'make-online-exam',
    prompt: 'make an online exam',
    tool: ['list_class_tests', 'list_chapters', 'list_classes'],
  },
  {
    id: 'publish-defaults',
    prompt: 'Publish the Optics Unit Test as an online exam for 9A',
    tool: ['publish_online_exam', 'list_classes'],
    before: { tool: 'list_class_tests', args: { query: 'optics' }, result: TESTS },
  },
  { id: 'add-student', prompt: 'add Ravi to class 9A', tool: ['list_classes'] },
  {
    id: 'add-student-card',
    prompt: 'add Ravi to class 9A',
    tool: ['add_students', 'list_students'],
    args: { classId: '7b1e9a10-2222-4c1d-8e2f-000000000009' },
    before: { tool: 'list_classes', args: {}, result: CLASSES },
  },
  {
    id: 'create-class',
    prompt: 'Create a new class called 7B',
    tool: ['list_classes', 'create_class'],
  },
  {
    id: 'reschedule-test',
    prompt: "reschedule tomorrow's test to Friday",
    tool: ['exam_calendar', 'list_class_tests'],
  },
  {
    id: 'reschedule-test-card',
    prompt: "reschedule tomorrow's test to Friday",
    tool: ['schedule_class_test'],
    args: { testId: '9f0c2b11-3333-4d5e-8f60-000000000002', date: '2026-12-18' },
    before: { tool: 'exam_calendar', args: {}, result: CALENDAR },
  },
  {
    id: 'cancel-scheduled',
    prompt: "Cancel tomorrow's test",
    tool: ['unschedule_class_test'],
    before: { tool: 'exam_calendar', args: {}, result: CALENDAR },
  },
  { id: 'delete-last-test', prompt: 'delete the last test', tool: ['list_class_tests'] },
  {
    id: 'delete-last-test-card',
    prompt: 'delete the last test',
    tool: ['delete_class_test'],
    args: { testId: '9f0c2b11-3333-4d5e-8f60-000000000002' },
    before: { tool: 'list_class_tests', args: {}, result: TESTS },
  },
  {
    id: 'edit-test',
    prompt: 'Remove question 3 from the Optics Unit Test',
    tool: ['edit_class_test', 'get_class_test'],
    before: { tool: 'list_class_tests', args: { query: 'optics' }, result: TESTS },
  },
  {
    id: 'exam-results',
    prompt: "show results of yesterday's exam",
    tool: ['list_online_exams', 'exam_results', 'get_online_exam'],
  },
  {
    id: 'exam-results-card',
    prompt: "show results of yesterday's exam",
    tool: ['exam_results', 'get_online_exam'],
    args: { examId: '5a2d7c33-4444-4e6f-9a71-000000000001' },
    before: { tool: 'list_online_exams', args: { when: 'past' }, result: EXAMS },
  },
  {
    id: 'hinglish-results',
    prompt: 'kal ke exam ka result dikhao',
    tool: ['list_online_exams', 'exam_results', 'get_online_exam'],
  },
  { id: 'plot-averages-short', prompt: 'plot class averages', tool: ['class_averages'] },
  {
    id: 'study-materials',
    prompt: 'list study materials for Ray Optics',
    tool: ['list_chapters'],
  },
  {
    id: 'report-question',
    prompt: 'Report question 4 of the Optics Unit Test as out of syllabus',
    tool: ['report_question', 'list_class_tests'],
  },
  {
    id: 'release-results',
    prompt: 'Release the results of the Optics Unit Test exam now',
    tool: ['set_exam_results'],
    args: { results: 'on_submit' },
    before: { tool: 'list_online_exams', args: {}, result: EXAMS },
  },
  { id: 'explain-osmosis', prompt: 'explain osmosis', tool: null },
];
