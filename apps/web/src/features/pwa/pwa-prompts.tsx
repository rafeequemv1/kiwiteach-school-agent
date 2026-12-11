import { RefreshCw, X } from 'lucide-react';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { t } from '../../i18n';
import { DARK_BUTTON } from '../../workspace';
import {
  DISMISS_KEY,
  installPrompt,
  isInAppBrowser,
  isIos,
  isMobileViewport,
  isStandalone,
  promptInstall,
  remember,
  remembered,
  subscribeInstallPrompt,
  wantsInstall,
} from './install';
import { applyUpdate, subscribeUpdate, waitingUpdate } from './register';

const SHOWN_KEY = 'kt-pwa-install-shown';
const SHOW_FOR_MS = 7000;

/**
 * The old app's install banner: on phones, once, for a few seconds (or on
 * any screen with ?install=1). Install uses the browser's prompt when there
 * is one, and otherwise says how (Share → Add to Home Screen on iOS).
 */
export function InstallBanner() {
  const canPrompt = useSyncExternalStore(subscribeInstallPrompt, () => installPrompt() !== null);
  const [show, setShow] = useState(false);
  const [help, setHelp] = useState(false);

  useEffect(() => {
    if (isStandalone()) return;
    const forced = wantsInstall();
    if (!forced && (remembered(DISMISS_KEY) || remembered(SHOWN_KEY) || !isMobileViewport())) {
      return;
    }
    setShow(true);
    remember(SHOWN_KEY);
    if (forced) return;
    const timer = window.setTimeout(() => setShow(false), SHOW_FOR_MS);
    return () => window.clearTimeout(timer);
  }, []);

  if (!show) return null;

  const dismiss = () => {
    remember(DISMISS_KEY);
    setShow(false);
  };

  const install = async () => {
    const outcome = isInAppBrowser() ? 'unavailable' : await promptInstall();
    if (outcome === 'unavailable') setHelp(true);
    else dismiss();
  };

  const helpText = isInAppBrowser()
    ? t('pwa.helpInApp')
    : isIos()
      ? t('pwa.helpIos')
      : !window.isSecureContext
        ? t('pwa.helpInsecure')
        : canPrompt
          ? t('pwa.installBody')
          : t('pwa.helpMenu');

  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(3.75rem+env(safe-area-inset-top))] z-[80] flex justify-center px-3">
      <div
        role="dialog"
        aria-label={t('pwa.installTitle')}
        className="pointer-events-auto flex w-full max-w-sm items-start gap-1.5 rounded-2xl border border-kiwi-border bg-kiwi-surface/95 px-2.5 py-2 shadow-lg backdrop-blur"
      >
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-[12px] text-kiwi-text">{t('pwa.installTitle')}</p>
          <p className="mt-0.5 text-[10px] text-kiwi-muted leading-snug">
            {help ? helpText : t('pwa.installBody')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void install()}
          className="shrink-0 rounded-lg bg-zinc-900 px-2 py-1.5 font-bold text-[10px] text-white dark:bg-white dark:text-zinc-900"
        >
          {t('pwa.install')}
        </button>
        <button
          type="button"
          onClick={dismiss}
          className="shrink-0 rounded-md p-0.5 text-kiwi-faint hover:text-kiwi-text"
          aria-label={t('pwa.dismiss')}
        >
          <X aria-hidden="true" className="size-4" />
        </button>
      </div>
    </div>
  );
}

/** "New version — reload", when a new build has been installed in the background. */
export function UpdatePrompt() {
  const ready = useSyncExternalStore(subscribeUpdate, () => waitingUpdate() !== null);
  const [later, setLater] = useState(false);
  if (!ready || later) return null;
  return (
    <div className="fixed inset-x-0 bottom-4 z-[80] flex justify-center px-3">
      <div
        role="status"
        className="flex items-center gap-3 rounded-xl border border-kiwi-border bg-kiwi-surface px-3 py-2 shadow-raised"
      >
        <span className="font-medium text-[13px] text-kiwi-text">{t('pwa.updateReady')}</span>
        <button type="button" onClick={applyUpdate} className={DARK_BUTTON}>
          <RefreshCw aria-hidden="true" className="size-3.5" />
          {t('pwa.reload')}
        </button>
        <button
          type="button"
          onClick={() => setLater(true)}
          className="text-[12.5px] text-kiwi-muted hover:text-kiwi-text"
        >
          {t('pwa.later')}
        </button>
      </div>
    </div>
  );
}
