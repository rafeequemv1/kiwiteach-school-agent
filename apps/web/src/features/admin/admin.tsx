import { APP_PATH } from '@kiwiteach/shared';
import { t } from '../../i18n';
import { AdminKnowledge } from '../knowledge/knowledge-page';
import { AdminQuestionDb } from '../knowledge/question-db-page';
import { usePath } from '../shell/route';
import { AdminAiModels } from './admin-ai-models';
import { AdminBilling } from './admin-billing';
import { AdminBlog } from './admin-blog';
import { AdminBlueprints } from './admin-blueprints';
import { AdminBranding } from './admin-branding';
import { AdminMockTests, AdminOverview } from './admin-extras';
import { ADMIN_ICON, type AdminPage, isAdminPage } from './admin-nav';
import { AdminPermissions } from './admin-permissions';
import { AdminPrompts } from './admin-prompts';
import { AdminSchools } from './admin-schools';
import { AdminSidebar } from './admin-sidebar';
import { AdminUsers } from './admin-staff';
import { AdminEmbeddings } from './labs/admin-embeddings';
import { AdminQuality } from './labs/admin-quality';

const ADMIN_PATH = `${APP_PATH}/admin`;

/** The page an address like /app/admin/billing points at; Overview by default. */
export function adminPageFromPath(pathname: string): AdminPage {
  const slug = pathname.startsWith(`${ADMIN_PATH}/`)
    ? pathname.slice(ADMIN_PATH.length + 1).split('/')[0]
    : undefined;
  return isAdminPage(slug) ? slug : 'overview';
}

const WIDE: AdminPage[] = [
  'blog',
  'billing',
  'schools',
  'knowledge',
  'question-db',
  'users',
  'permissions',
];

/** The platform admin area for KiwiTeach operators, laid out like the old admin. */
export function Admin() {
  const [path, navigate] = usePath();
  const page = adminPageFromPath(path);
  const Icon = ADMIN_ICON[page];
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
          <div
            className={`mx-auto grid w-full ${WIDE.includes(page) ? 'max-w-6xl' : 'max-w-4xl'} grid-cols-[minmax(0,1fr)] content-start gap-5 p-4 sm:p-6`}
          >
            <AdminBody page={page} />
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
    case 'users':
      return <AdminUsers />;
    case 'permissions':
      return <AdminPermissions />;
    case 'branding':
      return <AdminBranding />;
    case 'ai':
      return <AdminAiModels />;
    case 'prompts':
      return <AdminPrompts />;
    case 'blueprints':
      return <AdminBlueprints />;
    case 'blog':
      return <AdminBlog />;
    case 'mock':
      return <AdminMockTests />;
    case 'knowledge':
      return <AdminKnowledge />;
    case 'question-db':
      return <AdminQuestionDb />;
    case 'embeddings':
      return <AdminEmbeddings />;
    case 'quality':
      return <AdminQuality />;
  }
}
