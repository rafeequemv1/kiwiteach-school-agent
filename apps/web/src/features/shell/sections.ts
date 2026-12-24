import type { AccountType, Permission } from '@kiwiteach/shared';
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
  | 'home'
  | 'past-papers'
  | 'chapter-tests'
  | 'results'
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
  | 'flask'
  | 'home'
  | 'pastPapers'
  | 'chapters'
  | 'results';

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
  home: { id: 'home', title: 'section.home', description: 'section.home.about', icon: 'home' },
  'past-papers': {
    id: 'past-papers',
    title: 'section.pastPapers',
    description: 'section.pastPapers.about',
    icon: 'pastPapers',
  },
  'chapter-tests': {
    id: 'chapter-tests',
    title: 'section.chapterTests',
    description: 'section.chapterTests.about',
    icon: 'chapters',
  },
  results: {
    id: 'results',
    title: 'section.results',
    description: 'section.results.about',
    icon: 'results',
  },
  'online-tests': {
    id: 'online-tests',
    title: 'section.onlineTests',
    description: 'section.onlineTests.about',
    icon: 'laptop',
    availableNow: [
      { label: 'link.neetPyq', href: '/neet/pyq' },
      { label: 'link.mockTests', href: '/neet/mock-tests' },
    ],
  },
  'mock-tests': {
    id: 'mock-tests',
    title: 'section.mockTests',
    description: 'section.mockTests.about',
    icon: 'flask',
    availableNow: [{ label: 'link.mockTests', href: '/neet/mock-tests' }],
  },
};

/** The school permission a workspace section needs (the API refuses its routes without it). */
const NEEDS: Partial<Record<SectionId, Permission>> = {
  'ai-chat': 'ai.use',
  'paper-tests': 'tests.write',
  'online-exams': 'tests.write',
  students: 'students.manage',
  reports: 'members.read',
  skills: 'ai.use',
};

const STAFF_NAV: SectionId[] = [
  'overview',
  'paper-tests',
  'online-exams',
  'students',
  'reports',
  'skills',
];

/** What every student sees: practice first, then the tests their teacher sets. */
const STUDENT_NAV: SectionId[] = [
  'home',
  'mock-tests',
  'past-papers',
  'chapter-tests',
  'results',
  'online-tests',
];

/**
 * Everything this person may do in any of their schools: each school's
 * effective permissions from GET /api/me (school role plus custom role
 * grants). Null without a school, when the account type alone decides.
 */
export function permissionsIn(
  schools: readonly { permissions?: readonly Permission[] }[],
): ReadonlySet<Permission> | null {
  if (schools.length === 0) return null;
  return new Set(schools.flatMap((s) => s.permissions ?? []));
}

const holds = (id: SectionId, perms: ReadonlySet<Permission>) => {
  const needed = NEEDS[id];
  return needed === undefined || perms.has(needed);
};

/**
 * The sidebar's Workspace list, in the old order. AI chat is the home, opened
 * by "New chat". With `perms`, staff sections show only when a school lets
 * the person do their job, and a student given extra grants sees those too.
 */
export function workspaceNav(
  accountType: AccountType,
  perms: ReadonlySet<Permission> | null = null,
): SectionId[] {
  if (accountType === 'student') {
    const extra = perms ? STAFF_NAV.filter((id) => NEEDS[id] && holds(id, perms)) : [];
    return [...STUDENT_NAV, ...extra];
  }
  return perms ? STAFF_NAV.filter((id) => holds(id, perms)) : STAFF_NAV;
}

export function homeSection(accountType: AccountType): SectionId {
  return accountType === 'student' ? 'home' : 'ai-chat';
}

/** Sections this person may open; others send them to their home section. */
export function canOpen(
  id: SectionId,
  accountType: AccountType,
  operator: boolean,
  perms: ReadonlySet<Permission> | null = null,
): boolean {
  if (id === 'settings') return true;
  // The platform admin pages are for KiwiTeach operators; schools manage themselves in Settings.
  if (id === 'admin') return operator;
  if (accountType === 'student') {
    if (STUDENT_NAV.includes(id)) return true;
    return perms !== null && NEEDS[id] !== undefined && holds(id, perms);
  }
  if (STUDENT_NAV.includes(id)) return false;
  return perms === null || holds(id, perms);
}

export function isSectionId(value: string): value is SectionId {
  return Object.hasOwn(SECTIONS, value);
}
