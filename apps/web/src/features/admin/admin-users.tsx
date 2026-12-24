import { APP_PATH } from '@kiwiteach/shared';
import { t } from '../../i18n';
import { usePath } from '../shell/route';
import { AdminAiChats } from './admin-ai-chats';
import { SegmentedTabs } from './admin-kit';
import { AdminUsers } from './admin-staff';

const USERS_PATH = `${APP_PATH}/admin/users`;
const CHATS_PATH = `${USERS_PATH}/ai-chats`;

/** Admin > Users: the accounts, and everyone's AI chats (/app/admin/users/ai-chats[/<chat>]). */
export function AdminUsersPage() {
  const [path, navigate] = usePath();
  const chats = path === CHATS_PATH || path.startsWith(`${CHATS_PATH}/`);
  const chatId = chats ? path.slice(CHATS_PATH.length + 1) || null : null;
  return (
    <div className="grid min-w-0 gap-4">
      <div className="w-full max-w-xs">
        <SegmentedTabs
          label={t('testHistory.view')}
          value={chats ? 'chats' : 'accounts'}
          onChange={(id) => navigate(id === 'chats' ? CHATS_PATH : USERS_PATH)}
          tabs={[
            { id: 'accounts', label: t('testHistory.accounts') },
            { id: 'chats', label: t('testHistory.chats') },
          ]}
        />
      </div>
      {chats ? (
        <AdminAiChats
          chatId={chatId}
          onOpen={(id) => navigate(id ? `${CHATS_PATH}/${id}` : CHATS_PATH)}
        />
      ) : (
        <AdminUsers />
      )}
    </div>
  );
}
