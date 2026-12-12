import { APP_PATH } from '@kiwiteach/shared';
import {
  Brain,
  Briefcase,
  Building2,
  Cable,
  CircleUserRound,
  CreditCard,
  Database,
  Gauge,
  type LucideIcon,
  Palette,
  PlugZap,
  Puzzle,
  Users,
} from 'lucide-react';
import type { MessageKey } from '../../i18n';
import { pathForSection, sectionFromPath } from '../shell/route';

/** The old Settings modal's left-hand sections, plus the new app's AI allowance. */
export type SettingsTab =
  | 'profile'
  | 'branding'
  | 'database'
  | 'institutes'
  | 'team'
  | 'skills'
  | 'memory'
  | 'allowance'
  | 'billing'
  | 'business'
  | 'mcp'
  | 'connect';

export interface TabInfo {
  id: SettingsTab;
  label: MessageKey;
  icon: LucideIcon;
}

const ALL: TabInfo[] = [
  { id: 'profile', label: 'wsSettings.nav.profile', icon: CircleUserRound },
  { id: 'branding', label: 'wsSettings.nav.branding', icon: Palette },
  { id: 'database', label: 'wsSettings.nav.database', icon: Database },
  { id: 'institutes', label: 'wsSettings.nav.institutes', icon: Building2 },
  { id: 'team', label: 'wsSettings.nav.team', icon: Users },
  { id: 'skills', label: 'wsSettings.nav.skills', icon: Puzzle },
  { id: 'memory', label: 'wsSettings.nav.memory', icon: Brain },
  { id: 'allowance', label: 'wsSettings.nav.allowance', icon: Gauge },
  { id: 'billing', label: 'wsSettings.nav.billing', icon: CreditCard },
  { id: 'business', label: 'wsSettings.nav.business', icon: Briefcase },
  { id: 'mcp', label: 'wsSettings.nav.mcp', icon: Cable },
  { id: 'connect', label: 'wsSettings.nav.connect', icon: PlugZap },
];

/**
 * Students have no AI chat, so no skills or memory, and they run no school.
 * Business shows only for owners of a business (Admin > Business names them).
 */
export function tabsFor(accountType: 'teacher' | 'student', ownsBusiness = false): TabInfo[] {
  if (accountType === 'student') {
    return ALL.filter((tab) => tab.id === 'profile' || tab.id === 'institutes');
  }
  return ownsBusiness ? ALL : ALL.filter((tab) => tab.id !== 'business');
}

function isTab(value: string): value is SettingsTab {
  return ALL.some((tab) => tab.id === value);
}

/** /app/skills opens on Skills; /app/settings/<tab> on that tab; otherwise Profile. */
export function tabFromPath(path: string): SettingsTab {
  if (sectionFromPath(path) === 'skills') return 'skills';
  const rest = path.slice(APP_PATH.length).split('/').filter(Boolean);
  const tab = rest[0] === 'settings' ? rest[1] : undefined;
  return tab && isTab(tab) ? tab : 'profile';
}

/** Skills keeps its own address, so the sidebar's Skills item stays lit. */
export function pathForTab(tab: SettingsTab): string {
  if (tab === 'skills') return pathForSection('skills');
  if (tab === 'profile') return pathForSection('settings');
  return `${pathForSection('settings')}/${tab}`;
}
