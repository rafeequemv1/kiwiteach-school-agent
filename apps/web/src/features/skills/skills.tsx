import { useMe } from '../auth/use-me';
import { SettingsModal } from '../settings/settings-modal';

/**
 * /app/skills: as in the old app, skills live in the Settings modal, so this
 * opens it on the Skills section (memory notes are the Memory section beside it).
 */
export function Skills() {
  const me = useMe();
  return me.data ? <SettingsModal me={me.data} /> : null;
}
