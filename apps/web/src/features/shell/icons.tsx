import {
  BarChart3,
  BookOpenCheck,
  ClipboardCheck,
  FileClock,
  FileText,
  FlaskConical,
  House,
  Laptop,
  LayoutDashboard,
  type LucideProps,
  MessageSquare,
  MonitorPlay,
  Puzzle,
  Settings,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';
import type { ComponentType } from 'react';
import type { IconName } from './sections';

/** Lucide equivalents of the Material icons the old sidebar used. */
const ICONS: Record<IconName, ComponentType<LucideProps>> = {
  chat: MessageSquare,
  overview: LayoutDashboard,
  paper: FileText,
  online: MonitorPlay,
  students: Users,
  reports: BarChart3,
  skills: Puzzle,
  settings: Settings,
  admin: ShieldCheck,
  review: ClipboardCheck,
  laptop: Laptop,
  flask: FlaskConical,
  home: House,
  pastPapers: FileClock,
  chapters: BookOpenCheck,
  results: TrendingUp,
};

export function SectionIcon({
  name,
  className = 'size-4',
}: {
  name: IconName;
  className?: string;
}) {
  const Icon = ICONS[name];
  return <Icon aria-hidden="true" className={className} />;
}
