import { routes, type SlideFigure } from '@kiwiteach/shared';
import { useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { useState } from 'react';
import { Dialog } from '../../../dialog';
import { t } from '../../../i18n';
import { api } from '../../../lib/api';
import { CenteredMessage, QuietButton } from '../../../ui';
import { ChapterPicker } from '../../question-bank/chapter-picker';
import { useBankChapters } from '../../question-bank/use-bank';

/**
 * Pictures from a chapter for a slide (the old app's chapter figures): pick a
 * chapter, then one of its figures or its questions' figures.
 */

function useSlideFigures(schoolId: string, chapterId: string | null) {
  return useQuery({
    queryKey: ['slide-figures', schoolId, chapterId],
    enabled: chapterId !== null,
    queryFn: ({ signal }) =>
      api(routes.slideFigures, { params: { schoolId, chapterId: chapterId ?? '' }, signal }),
    staleTime: 5 * 60_000,
  });
}

export function FigurePicker({
  schoolId,
  slide,
  onPick,
  onClose,
}: {
  schoolId: string;
  /** 1-based slide number, for the title. */
  slide: number;
  onPick: (figure: SlideFigure) => void;
  onClose: () => void;
}) {
  const bank = useBankChapters(schoolId);
  const [chapterId, setChapterId] = useState<string | null>(null);
  const figures = useSlideFigures(schoolId, chapterId);
  return (
    <Dialog onClose={onClose} label={t('deck.figureFor', { n: slide })} closeOnBackdrop>
      <div className="grid max-h-[85dvh] w-[min(56rem,95vw)] grid-rows-[auto_minmax(0,1fr)] overflow-hidden rounded-2xl border border-kiwi-border bg-kiwi-bg text-kiwi-text shadow-xl">
        <div className="flex items-center gap-2 border-kiwi-border border-b px-4 py-3">
          <h2 className="min-w-0 flex-1 font-semibold text-sm">
            {t('deck.figureFor', { n: slide })}
          </h2>
          <QuietButton type="button" aria-label={t('deck.closeFigures')} onClick={onClose}>
            <X aria-hidden="true" className="size-4" />
          </QuietButton>
        </div>
        <div className="grid min-h-0 gap-4 overflow-y-auto p-4 md:grid-cols-[16rem_minmax(0,1fr)]">
          <div className="min-w-0">
            {bank.data ? (
              <ChapterPicker
                bank={bank.data}
                chapterId={chapterId}
                onPick={(c) => setChapterId(c.id)}
              />
            ) : (
              <p className="text-kiwi-muted text-sm">{t('common.loading')}</p>
            )}
          </div>
          <div className="min-w-0">
            {chapterId === null ? (
              <CenteredMessage>{t('deck.pickChapter')}</CenteredMessage>
            ) : figures.isPending ? (
              <CenteredMessage>{t('common.loading')}</CenteredMessage>
            ) : (figures.data?.figures.length ?? 0) === 0 ? (
              <CenteredMessage>{t('deck.noFigures')}</CenteredMessage>
            ) : (
              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {figures.data?.figures.map((f) => (
                  <li key={f.url}>
                    <button
                      type="button"
                      onClick={() => {
                        onPick(f);
                        onClose();
                      }}
                      className="grid w-full gap-1 rounded-lg border border-kiwi-border bg-white p-1.5 text-left hover:border-kiwi-border-strong"
                    >
                      <img
                        src={f.url}
                        alt={f.caption}
                        loading="lazy"
                        className="aspect-[4/3] w-full object-contain"
                      />
                      <span className="truncate text-[11px] text-slate-600">
                        {f.caption || (f.source === 'question' ? t('deck.fromQuestion') : '')}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </Dialog>
  );
}
