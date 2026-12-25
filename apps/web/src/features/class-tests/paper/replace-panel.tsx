import { DIFFICULTIES, STYLE_KINDS } from '@kiwiteach/shared';
import { useState } from 'react';
import { t } from '../../../i18n';
import type { ReplaceOptions } from '../use-class-tests';

type Difficulty = (typeof DIFFICULTIES)[number];
type Style = (typeof STYLE_KINDS)[number];

const pill = (on: boolean) =>
  `inline-flex min-h-7 items-center justify-center rounded-md border px-1.5 py-1 font-semibold text-[11px] leading-tight ${on ? 'border-kiwi-text bg-kiwi-text text-kiwi-bg' : 'border-kiwi-border text-kiwi-text-2 hover:bg-kiwi-hover'}`;
const TITLE = 'font-semibold text-[10px] text-kiwi-faint uppercase tracking-wide';

/** The old paper's replace menu: pick a difficulty and a style, then Replace from the bank. */
export function ReplacePanel({
  difficulty,
  kind,
  hasTopic,
  onReplace,
}: {
  difficulty: string | null;
  kind: string;
  hasTopic: boolean;
  onReplace: (options: ReplaceOptions) => void;
}) {
  const [level, setLevel] = useState<Difficulty | 'any'>(
    DIFFICULTIES.find((d) => d === difficulty) ?? 'any',
  );
  const [style, setStyle] = useState<Style | 'any'>(STYLE_KINDS.find((k) => k === kind) ?? 'any');
  const [sameTopic, setSameTopic] = useState(false);
  return (
    <div className="grid gap-2">
      <p className={TITLE}>{t('paperTools.difficulty')}</p>
      <div className="grid grid-cols-4 gap-1">
        {(['any', ...DIFFICULTIES] as const).map((d) => (
          <button
            key={d}
            type="button"
            aria-pressed={level === d}
            onClick={() => setLevel(d)}
            className={pill(level === d)}
          >
            {d === 'any' ? t('paperTools.any') : d}
          </button>
        ))}
      </div>
      <p className={TITLE}>{t('paperTools.style')}</p>
      <div className="grid grid-cols-2 gap-1">
        {(['any', ...STYLE_KINDS] as const).map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={style === k}
            onClick={() => setStyle(k)}
            className={pill(style === k)}
          >
            {k === 'any' ? t('paperTools.any') : t(`bank.kind.${k}`)}
          </button>
        ))}
      </div>
      {hasTopic && (
        <label className="flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={sameTopic}
            onChange={(e) => setSameTopic(e.target.checked)}
          />
          {t('paperTools.sameTopic')}
        </label>
      )}
      <button
        type="button"
        onClick={() =>
          onReplace({ difficulty: level, kind: style, ...(sameTopic && { sameTopic: 'true' }) })
        }
        className="h-8 rounded-md bg-zinc-900 font-semibold text-[12px] text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900"
      >
        {t('tests.replace')}
      </button>
    </div>
  );
}
