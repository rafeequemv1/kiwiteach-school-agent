import { ImagePlus, Trash2 } from 'lucide-react';
import { t } from '../../../i18n';

const LINK =
  'inline-flex w-fit items-center gap-1 text-[11px] text-kiwi-muted hover:text-kiwi-text';

/** A slide's picture in the deck editor: a thumbnail with change and remove, or an add button. */
export function SlideFigureRow({
  image,
  n,
  onPick,
  onRemove,
}: {
  image: string | undefined;
  n: number;
  onPick: () => void;
  onRemove: () => void;
}) {
  if (!image) {
    return (
      <button type="button" onClick={onPick} className={LINK}>
        <ImagePlus aria-hidden="true" className="size-3.5" />
        {t('deck.addFigure')}
      </button>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <img
        src={image}
        alt={t('deck.figureFor', { n })}
        className="h-14 w-20 rounded border border-kiwi-border bg-white object-contain"
      />
      <button type="button" onClick={onPick} className={LINK}>
        <ImagePlus aria-hidden="true" className="size-3.5" />
        {t('deck.changeFigure')}
      </button>
      <button type="button" onClick={onRemove} className={LINK}>
        <Trash2 aria-hidden="true" className="size-3.5" />
        {t('deck.removeFigure')}
      </button>
    </div>
  );
}
