import { t } from '../../../i18n';
import { GLYPHS, Glyph } from './glyphs';
import type { Menu } from './plus-menu';

/** The composer's buttons: +, the model, the microphone and send (Stop while answering). */
export function composerButtons({
  hero,
  menu,
  onMenu,
  focus,
  dictation,
  busy,
  canSend,
  onSend,
  onStop,
}: {
  hero: boolean;
  menu: Menu | 'model' | null;
  onMenu: (menu: Menu | 'model' | null) => void;
  focus: () => void;
  dictation: { canDictate: boolean; listening: boolean; toggle: () => void };
  busy: boolean;
  canSend: boolean;
  onSend: () => void;
  onStop: () => void;
}) {
  const round = hero ? 'rounded-[8px]' : 'rounded-full';
  const plusOpen = menu !== null && menu !== 'model';

  const plus = (
    <button
      type="button"
      aria-label={t('agent.add')}
      aria-expanded={plusOpen}
      onClick={() => {
        onMenu(menu ? null : 'plus');
        focus();
      }}
      className={`flex size-7 shrink-0 items-center justify-center transition-[background-color,color,transform] duration-150 hover:bg-kiwi-hover hover:text-kiwi-text active:scale-[0.94] ${round} ${plusOpen ? 'bg-kiwi-hover text-kiwi-text' : 'text-kiwi-faint'}`}
    >
      <Glyph size={16} strokeWidth={2}>
        {GLYPHS.plus}
      </Glyph>
    </button>
  );

  const model = (
    <div className="relative shrink-0">
      <button
        type="button"
        aria-label={t('agent.model')}
        aria-expanded={menu === 'model'}
        onClick={() => onMenu(menu === 'model' ? null : 'model')}
        className={`flex h-7 items-center gap-1 px-1.5 font-medium text-[12px] text-kiwi-text-2 transition-colors hover:bg-kiwi-hover hover:text-kiwi-text ${round}`}
      >
        {t('agent.modelName')}
        <span className="text-kiwi-faint">
          <Glyph size={11} strokeWidth={2.4}>
            {GLYPHS.chevron}
          </Glyph>
        </span>
      </button>
      {menu === 'model' && (
        <div className="kiwi-pop-in absolute bottom-full left-0 z-30 mb-2 w-48 rounded-[10px] bg-kiwi-surface p-1 shadow-raised">
          <div className="flex h-7.5 items-center gap-2 rounded-[6px] bg-kiwi-hover px-2 text-kiwi-text">
            <span className="min-w-0 flex-1 truncate font-medium text-[12.5px]">
              {t('agent.modelName')}
            </span>
            <span className="shrink-0 text-[11px] text-kiwi-faint">{t('agent.modelTag')}</span>
            <Glyph size={13} strokeWidth={2.5}>
              {GLYPHS.check}
            </Glyph>
          </div>
        </div>
      )}
    </div>
  );

  const mic = (
    <button
      type="button"
      aria-label={
        dictation.listening
          ? t('agent.dictateStop')
          : dictation.canDictate
            ? t('agent.dictate')
            : t('agent.dictateNone')
      }
      aria-pressed={dictation.listening}
      disabled={!dictation.canDictate}
      onClick={dictation.toggle}
      className={`flex size-7 shrink-0 items-center justify-center transition-[background-color,color,transform] duration-150 active:scale-[0.94] disabled:opacity-40 ${round} ${dictation.listening ? 'bg-brand-500/10 text-brand-600' : 'text-kiwi-faint hover:bg-kiwi-hover hover:text-kiwi-text'}`}
    >
      <Glyph size={15} strokeWidth={2}>
        {GLYPHS.mic}
      </Glyph>
    </button>
  );

  const send = busy ? (
    <button
      type="button"
      onClick={onStop}
      aria-label={t('chat.stop')}
      className={`flex size-7 shrink-0 items-center justify-center bg-kiwi-text text-kiwi-surface ${round}`}
    >
      <Glyph size={16}>{GLYPHS.stop}</Glyph>
    </button>
  ) : (
    <button
      type="button"
      onClick={onSend}
      disabled={!canSend}
      aria-label={t('chat.send')}
      className={`flex size-7 shrink-0 items-center justify-center transition-[background-color,color,transform] duration-200 enabled:active:scale-[0.94] ${round} ${canSend ? 'bg-kiwi-text text-kiwi-surface' : 'bg-kiwi-border-strong text-kiwi-text-2'}`}
    >
      <Glyph size={16} strokeWidth={2.4}>
        {GLYPHS.send}
      </Glyph>
    </button>
  );

  return { plus, model, mic, send };
}
