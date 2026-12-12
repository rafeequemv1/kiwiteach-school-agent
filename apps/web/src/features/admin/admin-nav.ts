import type { LucideIcon } from 'lucide-react';
import {
  Atom,
  BookOpen,
  Briefcase,
  ClipboardCheck,
  DatabaseZap,
  FileBarChart,
  FileText,
  Fingerprint,
  FlaskConical,
  LayoutDashboard,
  MonitorPlay,
  Network,
  Newspaper,
  Palette,
  Puzzle,
  ScanLine,
  ScanSearch,
  ShieldCheck,
  Sigma,
  Sparkles,
  SquareTerminal,
  Table2,
  Ticket,
  UserCog,
} from 'lucide-react';
import type { MessageKey } from '../../i18n';
import type { SectionId } from '../shell/sections';

/** The admin pages shown inside the admin area, each at /app/admin/<id>. */
export const ADMIN_PAGES = [
  'overview',
  'schools',
  'branding',
  'ai',
  'blog',
  'blueprints',
  'users',
  'permissions',
  'billing',
  'prompts',
  'mock',
  'knowledge',
  'question-db',
  'question-table',
  'embeddings',
  'quality',
  'latex',
  'smiles',
  'omr',
  'db-assistant',
  'architecture',
  'skills-catalog',
] as const;
export type AdminPage = (typeof ADMIN_PAGES)[number];

export const isAdminPage = (value: string | undefined): value is AdminPage =>
  (ADMIN_PAGES as readonly string[]).includes(value ?? '');

export type AdminNavItem =
  | { kind: 'page'; id: AdminPage; icon: LucideIcon }
  | { kind: 'link'; section: SectionId; label: MessageKey; icon: LucideIcon };

/** Grouped like the old admin sidebar (Workspace, Organization, …). */
export const ADMIN_NAV: { title: MessageKey; items: AdminNavItem[] }[] = [
  {
    title: 'adminNav.group.workspace',
    items: [
      { kind: 'link', section: 'paper-tests', label: 'adminNav.classTests', icon: FileText },
      { kind: 'link', section: 'online-exams', label: 'adminNav.onlineTests', icon: MonitorPlay },
    ],
  },
  {
    title: 'adminNav.group.organization',
    items: [
      { kind: 'page', id: 'overview', icon: LayoutDashboard },
      { kind: 'page', id: 'schools', icon: Briefcase },
      { kind: 'page', id: 'branding', icon: Palette },
      { kind: 'page', id: 'ai', icon: Sparkles },
      { kind: 'page', id: 'blog', icon: Newspaper },
      { kind: 'page', id: 'blueprints', icon: FileBarChart },
    ],
  },
  {
    title: 'adminNav.group.curriculum',
    items: [
      {
        kind: 'link',
        section: 'question-bank-review',
        label: 'adminNav.review',
        icon: ClipboardCheck,
      },
    ],
  },
  {
    title: 'adminNav.group.libraries',
    items: [
      { kind: 'page', id: 'knowledge', icon: BookOpen },
      { kind: 'page', id: 'question-db', icon: DatabaseZap },
      { kind: 'page', id: 'question-table', icon: Table2 },
      { kind: 'page', id: 'embeddings', icon: Fingerprint },
    ],
  },
  {
    title: 'adminNav.group.people',
    items: [
      { kind: 'page', id: 'users', icon: UserCog },
      { kind: 'page', id: 'permissions', icon: ShieldCheck },
      { kind: 'page', id: 'billing', icon: Ticket },
    ],
  },
  {
    title: 'adminNav.group.labs',
    items: [
      { kind: 'page', id: 'prompts', icon: SquareTerminal },
      { kind: 'page', id: 'mock', icon: FlaskConical },
      { kind: 'page', id: 'quality', icon: ScanSearch },
      { kind: 'page', id: 'skills-catalog', icon: Puzzle },
      { kind: 'page', id: 'db-assistant', icon: DatabaseZap },
      { kind: 'page', id: 'latex', icon: Sigma },
      { kind: 'page', id: 'smiles', icon: Atom },
      { kind: 'page', id: 'omr', icon: ScanLine },
      { kind: 'page', id: 'architecture', icon: Network },
    ],
  },
];

export const ADMIN_ICON: Record<AdminPage, LucideIcon> = Object.fromEntries(
  ADMIN_NAV.flatMap((g) => g.items).flatMap((i) => (i.kind === 'page' ? [[i.id, i.icon]] : [])),
) as Record<AdminPage, LucideIcon>;
