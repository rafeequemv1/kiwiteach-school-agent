/**
 * The "Exams" mega menu (header on desktop, grouped list in the mobile drawer)
 * and the Exams column of the footer. An item with `tab` is an in-app route;
 * one with only `href` is a page the Worker renders (full page load).
 */
export type ExamMenuItem = { label: string; href: string; tab?: string };
export type ExamMenuGroup = { title: string; hub: ExamMenuItem; items: ExamMenuItem[] };

export const EXAM_MENU: ExamMenuGroup[] = [
  {
    title: 'NEET',
    hub: { label: 'NEET hub', href: '/neet', tab: 'neet-hub' },
    items: [
      { label: 'Past papers 2012–2026', href: '/neet/pyq', tab: 'neet' },
      { label: 'Chapter-wise PYQs', href: '/neet/pyq/physics' },
      { label: 'Mock tests', href: '/neet/mock-tests', tab: 'mock-tests' },
      { label: 'Syllabus', href: '/neet/syllabus' },
      { label: 'Chapter weightage', href: '/neet/chapter-weightage' },
      { label: 'Exam pattern', href: '/neet/exam-pattern' },
      { label: 'Eligibility', href: '/neet/eligibility' },
      { label: 'Exam day', href: '/neet/exam-day' },
      { label: 'For coaching centres', href: '/neet/test-prep', tab: 'test-prep' },
    ],
  },
  {
    title: 'IISER IAT',
    hub: { label: 'IISER hub', href: '/iiser', tab: 'iiser-hub' },
    items: [{ label: 'Past papers 2017–2025', href: '/iiser/pyq', tab: 'iiser' }],
  },
];
