import type { LucideIcon } from 'lucide-react';
import {
  BookMarked,
  BookOpen,
  Briefcase,
  ClipboardList,
  DatabaseZap,
  FileBarChart,
  Flag,
  History,
  LayoutDashboard,
  Library,
  ShieldCheck,
  Sparkles,
  Ticket,
  UserCog,
} from 'lucide-react';
import type { MessageKey } from '../../i18n';
import type { SectionId } from '../shell/sections';

/** The admin pages shown inside the admin area, each at /app/admin/<id>. */
export const ADMIN_PAGES = [
  'overview',
  'schools',
  'ai',
  'blueprints',
  'syllabus',
  'users',
  'test-history',
  'onboarding',
  'permissions',
  'billing',
  'knowledge',
  'question-db',
  'flags',
] as const;
export type AdminPage = (typeof ADMIN_PAGES)[number];

export const isAdminPage = (value: string | undefined): value is AdminPage =>
  (ADMIN_PAGES as readonly string[]).includes(value ?? '');

export type AdminNavItem =
  | { kind: 'page'; id: AdminPage; icon: LucideIcon }
  | { kind: 'link'; section: SectionId; label: MessageKey; icon: LucideIcon };

/** Grouped like the old admin sidebar (Organization, Curriculum, …). */
export const ADMIN_NAV: { title: MessageKey; items: AdminNavItem[] }[] = [
  {
    title: 'adminNav.group.organization',
    items: [
      { kind: 'page', id: 'overview', icon: LayoutDashboard },
      { kind: 'page', id: 'schools', icon: Briefcase },
      { kind: 'page', id: 'ai', icon: Sparkles },
      { kind: 'page', id: 'blueprints', icon: FileBarChart },
    ],
  },
  {
    title: 'adminNav.group.curriculum',
    items: [
      { kind: 'page', id: 'syllabus', icon: BookMarked },
      {
        kind: 'link',
        section: 'question-bank-review',
        label: 'section.review',
        icon: Library,
      },
    ],
  },
  {
    title: 'adminNav.group.libraries',
    items: [
      { kind: 'page', id: 'knowledge', icon: BookOpen },
      { kind: 'page', id: 'question-db', icon: DatabaseZap },
      { kind: 'page', id: 'flags', icon: Flag },
    ],
  },
  {
    title: 'adminNav.group.people',
    items: [
      { kind: 'page', id: 'users', icon: UserCog },
      { kind: 'page', id: 'test-history', icon: History },
      { kind: 'page', id: 'onboarding', icon: ClipboardList },
      { kind: 'page', id: 'permissions', icon: ShieldCheck },
      { kind: 'page', id: 'billing', icon: Ticket },
    ],
  },
];

export const ADMIN_ICON: Record<AdminPage, LucideIcon> = Object.fromEntries(
  ADMIN_NAV.flatMap((g) => g.items).flatMap((i) => (i.kind === 'page' ? [[i.id, i.icon]] : [])),
) as Record<AdminPage, LucideIcon>;
