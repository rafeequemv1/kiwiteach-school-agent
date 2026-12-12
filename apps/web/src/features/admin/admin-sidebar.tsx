import { ArrowLeft, ChevronsLeft, ChevronsRight, CircleX } from 'lucide-react';
import { useState } from 'react';
import { t } from '../../i18n';
import { pathForSection, usePath } from '../shell/route';
import { ADMIN_NAV, type AdminNavItem, type AdminPage } from './admin-nav';

const ITEM = 'flex w-full items-center gap-2 rounded-md border px-2 py-1.5 text-left text-xs';
const ACTIVE =
  'border-brand-500/40 bg-brand-500/[0.22] font-medium text-brand-700 dark:text-indigo-200';
const IDLE = 'border-transparent text-kiwi-muted hover:bg-kiwi-hover hover:text-kiwi-text';

/** The old admin's left menu: grouped, with icons, and collapsible. */
export function AdminSidebar({
  page,
  onPage,
}: {
  page: AdminPage;
  onPage: (id: AdminPage) => void;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [, navigate] = usePath();
  const leave = () => navigate(pathForSection('ai-chat'));
  const label = (item: AdminNavItem) =>
    t(item.kind === 'page' ? `admin.tab.${item.id}` : item.label);
  const go = (item: AdminNavItem) =>
    item.kind === 'page' ? onPage(item.id) : navigate(pathForSection(item.section));

  return (
    <>
      <nav
        aria-label={t('adminNav.label')}
        className={`hidden shrink-0 flex-col overflow-y-auto border-kiwi-border border-r bg-kiwi-surface px-1.5 py-2 md:flex ${
          collapsed ? 'w-14' : 'w-[12.25rem]'
        }`}
      >
        <div className="mb-1 flex items-center gap-1 px-0.5">
          {!collapsed && (
            <span className="flex-1 font-semibold text-[9px] text-kiwi-faint uppercase tracking-wide">
              {t('adminNav.label')}
            </span>
          )}
          <button
            type="button"
            onClick={leave}
            title={t('adminNav.close')}
            aria-label={t('adminNav.close')}
            className="grid size-6 place-items-center rounded-md text-kiwi-muted hover:bg-kiwi-hover"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            title={t(collapsed ? 'adminNav.expand' : 'adminNav.collapse')}
            aria-label={t(collapsed ? 'adminNav.expand' : 'adminNav.collapse')}
            className="grid size-6 place-items-center rounded-md text-kiwi-muted hover:bg-kiwi-hover"
          >
            {collapsed ? (
              <ChevronsRight className="size-3.5" aria-hidden="true" />
            ) : (
              <ChevronsLeft className="size-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
        <button type="button" onClick={leave} className={`${ITEM} ${IDLE} mb-2`}>
          <CircleX className="size-[18px] shrink-0" aria-hidden="true" />
          {!collapsed && <span className="truncate">{t('adminNav.close')}</span>}
        </button>
        {ADMIN_NAV.map((group, idx) => (
          <div
            key={group.title}
            className={
              collapsed ? (idx > 0 ? 'mt-1.5 border-kiwi-border border-t pt-1.5' : '') : 'mb-2'
            }
          >
            {!collapsed && (
              <p className="mb-0.5 px-0.5 font-semibold text-[8px] text-kiwi-faint uppercase tracking-wide">
                {t(group.title)}
              </p>
            )}
            <div className="flex flex-col gap-px">
              {group.items.map((item) => {
                const Icon = item.icon;
                const on = item.kind === 'page' && item.id === page;
                return (
                  <button
                    key={item.kind === 'page' ? item.id : item.section}
                    type="button"
                    onClick={() => go(item)}
                    title={collapsed ? label(item) : undefined}
                    aria-current={on ? 'page' : undefined}
                    className={`${ITEM} ${on ? ACTIVE : IDLE} ${collapsed ? 'justify-center' : ''}`}
                  >
                    <Icon className="size-[18px] shrink-0" aria-hidden="true" />
                    {!collapsed && <span className="truncate">{label(item)}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
      <div className="border-kiwi-border border-b bg-kiwi-surface px-3 py-2 md:hidden">
        <p className="mb-1 font-semibold text-[10px] text-kiwi-faint uppercase tracking-wide">
          {t('adminNav.goTo')}
        </p>
        <div className="flex gap-1 overflow-x-auto pb-1">
          {ADMIN_NAV.flatMap((g) => g.items).map((item) => {
            const on = item.kind === 'page' && item.id === page;
            return (
              <button
                key={item.kind === 'page' ? item.id : item.section}
                type="button"
                onClick={() => go(item)}
                className={`shrink-0 rounded-full border px-2.5 py-1 text-xs ${on ? ACTIVE : `${IDLE} border-kiwi-border`}`}
              >
                {label(item)}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
