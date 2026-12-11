import type { AccountType } from '@kiwiteach/shared';
import type { MessageKey } from '../../i18n';

/**
 * Every section of the old app, under the same web addresses it had under
 * /dashboard (now /app). Sections not rebuilt yet show a "coming soon" page.
 */
export type SectionId =
  | 'ai-chat'
  | 'overview'
  | 'paper-tests'
  | 'online-exams'
  | 'students'
  | 'reports'
  | 'skills'
  | 'settings'
  | 'admin'
  | 'question-bank-review'
  | 'online-tests'
  | 'mock-tests';

export type IconName =
  | 'chat'
  | 'overview'
  | 'paper'
  | 'online'
  | 'students'
  | 'reports'
  | 'skills'
  | 'settings'
  | 'admin'
  | 'review'
  | 'laptop'
  | 'flask';

export interface Section {
  id: SectionId;
  title: MessageKey;
  description: MessageKey;
  icon: IconName;
  /** Pages on the public site that already do part of this job. */
  availableNow?: { label: MessageKey; href: string }[];
}

export const SECTIONS: Record<SectionId, Section> = {
  'ai-chat': {
    id: 'ai-chat',
    title: 'section.aiChat',
    description: 'section.aiChat.about',
    icon: 'chat',
  },
  overview: {
    id: 'overview',
    title: 'section.overview',
    description: 'section.overview.about',
    icon: 'overview',
  },
  'paper-tests': {
    id: 'paper-tests',
    title: 'section.paperTests',
    description: 'section.paperTests.about',
    icon: 'paper',
    availableNow: [
      { label: 'link.questionPaperMaker', href: '/tools/question-paper-generator' },
      { label: 'link.omrSheet', href: '/tools/omr-sheet-generator' },
    ],
  },
  'online-exams': {
    id: 'online-exams',
    title: 'section.onlineExams',
    description: 'section.onlineExams.about',
    icon: 'online',
  },
  students: {
    id: 'students',
    title: 'section.students',
    description: 'section.students.about',
    icon: 'students',
  },
  reports: {
    id: 'reports',
    title: 'section.reports',
    description: 'section.reports.about',
    icon: 'reports',
  },
  skills: {
    id: 'skills',
    title: 'section.skills',
    description: 'section.skills.about',
    icon: 'skills',
  },
  settings: {
    id: 'settings',
    title: 'section.settings',
    description: 'section.settings.about',
    icon: 'settings',
  },
  admin: { id: 'admin', title: 'section.admin', description: 'section.admin.about', icon: 'admin' },
  'question-bank-review': {
    id: 'question-bank-review',
    title: 'section.review',
    description: 'section.review.about',
    icon: 'review',
  },
  'online-tests': {
    id: 'online-tests',
    title: 'section.onlineTests',
    description: 'section.onlineTests.about',
    icon: 'laptop',
    availableNow: [
      { label: 'link.neetPyq', href: '/neet-pyq' },
      { label: 'link.mockTests', href: '/mock-tests' },
    ],
  },
  'mock-tests': {
    id: 'mock-tests',
    title: 'section.mockTests',
    description: 'section.mockTests.about',
    icon: 'flask',
    availableNow: [{ label: 'link.mockTests', href: '/mock-tests' }],
  },
};

/** The sidebar's Workspace list, in the old order. AI chat is the home, opened by "New chat". */
export function workspaceNav(accountType: AccountType): SectionId[] {
  if (accountType === 'student') return ['online-tests', 'mock-tests'];
  return ['overview', 'paper-tests', 'online-exams', 'students', 'reports', 'skills'];
}

export function homeSection(accountType: AccountType): SectionId {
  return accountType === 'student' ? 'online-tests' : 'ai-chat';
}

/** Sections this person may open; others send them to their home section. */
export function canOpen(id: SectionId, accountType: AccountType, operator: boolean): boolean {
  if (id === 'settings') return true;
  // The platform admin pages are for KiwiTeach operators; schools manage themselves in Settings.
  if (id === 'admin') return operator;
  if (accountType === 'student') return id === 'online-tests' || id === 'mock-tests';
  if (id === 'online-tests' || id === 'mock-tests') return false;
  return true;
}

export function isSectionId(value: string): value is SectionId {
  return Object.hasOwn(SECTIONS, value);
}
