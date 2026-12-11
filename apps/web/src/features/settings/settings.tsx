import type { ResponseOf, routes } from '@kiwiteach/shared';
import { SettingsModal } from './settings-modal';

type Me = ResponseOf<typeof routes.me>;

/** Settings at /app/settings[/<section>]: the old app's Settings modal over the workspace. */
export function Settings({ me }: { me: Me }) {
  return <SettingsModal me={me} />;
}
