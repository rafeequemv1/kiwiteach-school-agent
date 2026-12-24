import { type MessageKey, t } from '../../i18n';
import { SectionIcon } from './icons';
import { pathForSection } from './route';
import { SECTIONS, type SectionId } from './sections';

const TABS: { id: SectionId; label: MessageKey }[] = [
  { id: 'home', label: 'study.tab.home' },
  { id: 'mock-tests', label: 'study.tab.mocks' },
  { id: 'past-papers', label: 'study.tab.papers' },
  { id: 'chapter-tests', label: 'study.tab.chapters' },
  { id: 'results', label: 'study.tab.results' },
];

/** A student's main sections along the bottom of a phone; wider screens have the sidebar. */
export function StudentTabs({
  active,
  onOpen,
}: {
  active: SectionId;
  onOpen: (id: SectionId) => void;
}) {
  return (
    <nav
      aria-label={t('study.tabs')}
      className="shrink-0 border-kiwi-border border-t bg-kiwi-sidebar pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="grid grid-cols-5">
        {TABS.map((tab) => {
          const current = tab.id === active;
          return (
            <li key={tab.id}>
              <a
                href={pathForSection(tab.id)}
                aria-current={current ? 'page' : undefined}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                  e.preventDefault();
                  onOpen(tab.id);
                }}
                className={`flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] focus-visible:outline-2 focus-visible:outline-brand-600 focus-visible:-outline-offset-2 ${
                  current ? 'font-semibold text-brand-700 dark:text-brand-500' : 'text-kiwi-muted'
                }`}
              >
                <SectionIcon name={SECTIONS[tab.id].icon} className="size-5" />
                {t(tab.label)}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
