/**
 * The "Exams" menu: on desktop the exam list sits on the left and hovering an exam shows its
 * main pages (the hub links the rest); the mobile drawer and the footer use the same list.
 * An item with `tab` is an in-app route; one with only `href` is a page the Worker renders.
 */
export type ExamMenuItem = { label: string; href: string; tab?: string };
export type ExamMenuGroup = {
  title: string;
  hint: string;
  hub: ExamMenuItem;
  items: ExamMenuItem[];
};

export const EXAM_MENU: ExamMenuGroup[] = [
  {
    title: 'NEET',
    hint: 'Medical entrance',
    hub: { label: 'NEET hub', href: '/neet', tab: 'neet-hub' },
    items: [
      { label: 'Past papers 2012–2026', href: '/neet/pyq', tab: 'neet' },
      { label: 'Mock tests', href: '/neet/mock-tests', tab: 'mock-tests' },
      { label: 'Syllabus', href: '/neet/syllabus' },
      { label: 'Exam pattern', href: '/neet/exam-pattern' },
    ],
  },
  {
    title: 'IISER IAT',
    hint: 'IISER aptitude test',
    hub: { label: 'IISER hub', href: '/iiser', tab: 'iiser-hub' },
    items: [
      { label: 'Past papers 2017–2025', href: '/iiser/pyq', tab: 'iiser' },
      { label: 'Mock tests', href: '/iiser/mock-test' },
      { label: 'Syllabus', href: '/iiser/syllabus' },
      { label: 'Exam pattern', href: '/iiser/exam-pattern' },
    ],
  },
];
