import type { ExamInfo } from '@kiwiteach/shared';
import { Maximize, ShieldAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Dialog } from '../../dialog';
import { t } from '../../i18n';
import { Button } from '../../ui';
import { canFullscreen } from './use-integrity';

/** True while the test asks for fullscreen and the page is not in it. */
export function useNeedsFullscreen(exam: ExamInfo, submitted: boolean) {
  const wanted = exam.requireFullscreen && !submitted && canFullscreen();
  const [inside, setInside] = useState(() => document.fullscreenElement !== null);
  useEffect(() => {
    const onChange = () => setInside(document.fullscreenElement !== null);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);
  return wanted && !inside;
}

/** Before the test, and after leaving fullscreen: go (back) into fullscreen to continue. */
export function FullscreenGate({ again }: { again: boolean }) {
  const [failed, setFailed] = useState(false);
  async function enter() {
    try {
      await document.documentElement.requestFullscreen();
    } catch {
      setFailed(true);
    }
  }
  return (
    <Dialog role="alertdialog" labelledBy="fullscreen-title" onClose={() => undefined}>
      <div className="grid w-full max-w-sm justify-items-start gap-4 rounded-2xl bg-kiwi-surface p-5 shadow-xl">
        <p id="fullscreen-title" className="font-medium">
          {t(again ? 'take.fullscreenAgain' : 'take.fullscreenStart')}
        </p>
        <p className="text-kiwi-muted text-sm">{t('take.fullscreenWhy')}</p>
        <Button onClick={enter} className="inline-flex items-center gap-2">
          <Maximize aria-hidden="true" className="size-4" />
          {t('take.fullscreenEnter')}
        </Button>
        {failed && <p className="text-kiwi-danger text-sm">{t('take.fullscreenFailed')}</p>}
      </div>
    </Dialog>
  );
}

/** A short warning after each integrity event, with the count against the limit. */
export function IntegrityNotice({
  total,
  limit,
  onHide,
}: {
  total: number;
  limit: number | null;
  onHide: () => void;
}) {
  useEffect(() => {
    const id = setTimeout(onHide, 6000);
    return () => clearTimeout(id);
  }, [onHide]);
  return (
    <div
      role="alert"
      className="fixed inset-x-4 top-16 z-30 mx-auto flex max-w-md items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-amber-900 text-sm shadow-lg dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100"
    >
      <ShieldAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <span>
        {limit === null
          ? t('take.integrityNoted', { n: total })
          : t('take.integrityLimit', { n: total, limit })}
      </span>
    </div>
  );
}
