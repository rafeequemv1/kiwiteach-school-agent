import { APP_PATH } from '@kiwiteach/shared';
import { Suspense } from 'react';
import { t } from '../../i18n';
import { AdminKnowledge } from '../knowledge/knowledge-page';
import { usePath } from '../shell/route';
import { AdminAiModels } from './admin-ai-models';
import { AdminBilling } from './admin-billing';
import { AdminBlueprints } from './admin-blueprints';
import { AdminOverview } from './admin-extras';
import { AdminFlags } from './admin-flags';
import { ADMIN_ICON, type AdminPage, isAdminPage } from './admin-nav';
import { AdminOnboarding } from './admin-onboarding';
import { AdminPermissions } from './admin-permissions';
import { AdminSchools } from './admin-schools';
import { AdminSidebar } from './admin-sidebar';
import { AdminTestHistory } from './admin-test-history';
import { AdminUsersPage } from './admin-users';
import { useAdminLiveChat } from './live-chat';
import { AdminQuestionDb } from './question-db/question-db-page';
import { AdminSyllabus } from './syllabus/syllabus-page';

const ADMIN_PATH = `${APP_PATH}/admin`;

/** The page an address like /app/admin/billing points at; Overview by default. */
export function adminPageFromPath(pathname: string): AdminPage {
  const slug = pathname.startsWith(`${ADMIN_PATH}/`)
    ? pathname.slice(ADMIN_PATH.length + 1).split('/')[0]
    : undefined;
  // The table moved inside Question DB; old bookmarks still open it.
  if (slug === 'question-table') return 'question-db';
  return isAdminPage(slug) ? slug : 'overview';
}

/** The platform admin area for KiwiTeach operators, laid out like the old admin. */
export function Admin() {
  const [path, navigate] = usePath();
  const page = adminPageFromPath(path);
  const Icon = ADMIN_ICON[page];
  useAdminLiveChat();
  return (
    <div className="flex h-full min-h-0 w-full flex-col md:flex-row">
      <AdminSidebar page={page} onPage={(id) => navigate(`${ADMIN_PATH}/${id}`)} />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 border-kiwi-border border-b bg-kiwi-surface px-4 py-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-kiwi-border bg-kiwi-surface-muted shadow-sm">
            <Icon className="size-5 text-kiwi-text-2" aria-hidden="true" />
          </span>
          <span className="grid min-w-0">
            <h1 className="truncate font-semibold text-[15px]">{t(`admin.tab.${page}`)}</h1>
            <span className="truncate text-kiwi-muted text-xs">{t(`adminNav.about.${page}`)}</span>
          </span>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {/* Full width like the old admin; each page sets its own layout. */}
          <div className="grid w-full grid-cols-[minmax(0,1fr)] content-start gap-4 p-4 md:p-5">
            <Suspense fallback={<p className="text-kiwi-muted text-sm">{t('common.loading')}</p>}>
              <AdminBody page={page} />
            </Suspense>
          </div>
        </div>
      </div>
    </div>
  );
}

function AdminBody({ page }: { page: AdminPage }) {
  switch (page) {
    case 'overview':
      return <AdminOverview />;
    case 'schools':
      return <AdminSchools />;
    case 'billing':
      return <AdminBilling />;
    case 'onboarding':
      return <AdminOnboarding />;
    case 'users':
      return <AdminUsersPage />;
    case 'test-history':
      return <AdminTestHistory />;
    case 'permissions':
      return <AdminPermissions />;
    case 'ai':
      return <AdminAiModels />;
    case 'blueprints':
      return <AdminBlueprints />;
    case 'syllabus':
      return <AdminSyllabus />;
    case 'knowledge':
      return <AdminKnowledge />;
    case 'flags':
      return <AdminFlags />;
    case 'question-db':
      return <AdminQuestionDb />;
  }
}
