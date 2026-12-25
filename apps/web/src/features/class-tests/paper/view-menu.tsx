import type { PaperLayout } from '@kiwiteach/shared';
import { ChevronDown, Eye } from 'lucide-react';
import { type MessageKey, t } from '../../../i18n';
import { NumberControl } from '../print/panel-controls';
import { Popover } from './popover';

type Patch = Partial<PaperLayout>;

/** The old paper's display menu, item by item: what is ticked, and what a tick changes. */
const ITEMS: {
  label: MessageKey;
  on: (l: PaperLayout) => boolean;
  set: (on: boolean) => Patch;
}[] = [
  { label: 'paper.columns.2', on: (l) => l.columns === 2, set: (on) => ({ columns: on ? 2 : 1 }) },
  { label: 'paperView.choices', on: (l) => l.showChoices, set: (showChoices) => ({ showChoices }) },
  {
    label: 'paperView.answerLines',
    on: (l) => l.answerLines > 0,
    set: (on) => ({ answerLines: on ? 4 : 0 }),
  },
  { label: 'paperView.answerKey', on: (l) => l.answerKey, set: (answerKey) => ({ answerKey }) },
  {
    label: 'paperView.explanations',
    on: (l) => l.answerKey && l.explanations,
    // Explanations print in the answer key.
    set: (on) => (on ? { explanations: true, answerKey: true } : { explanations: false }),
  },
  { label: 'paperView.marks', on: (l) => l.showMarks, set: (showMarks) => ({ showMarks }) },
  { label: 'paperView.topic', on: (l) => l.showTopic, set: (showTopic) => ({ showTopic }) },
  { label: 'paperView.chapter', on: (l) => l.showChapter, set: (showChapter) => ({ showChapter }) },
  {
    label: 'paperView.difficulty',
    on: (l) => l.showDifficulty,
    set: (showDifficulty) => ({ showDifficulty }),
  },
  { label: 'paperView.time', on: (l) => l.showTime, set: (showTime) => ({ showTime }) },
  { label: 'paperView.rating', on: (l) => l.showRating, set: (showRating) => ({ showRating }) },
  {
    label: 'paperView.sourceFigure',
    on: (l) => l.sourceFigure,
    set: (sourceFigure) => ({ sourceFigure }),
  },
  {
    label: 'paperView.sections',
    on: (l) => l.sections === 'subject',
    set: (on) => ({ sections: on ? 'subject' : 'none' }),
  },
  { label: 'paperView.cover', on: (l) => l.coverPage, set: (coverPage) => ({ coverPage }) },
  {
    label: 'paperView.syllabus',
    on: (l) => l.coverPage && l.coverChapters,
    // The chapter list prints on the cover page.
    set: (on) => (on ? { coverChapters: true, coverPage: true } : { coverChapters: false }),
  },
];

/** What the paper shows: each change is drawn at once and saved with the test. */
export function ViewMenu({
  layout,
  onChange,
  onMore,
  className,
}: {
  layout: PaperLayout;
  onChange: (patch: Patch) => void;
  /** Opens the print page, with every other layout choice, sets and the OMR sheet. */
  onMore: () => void;
  className: string;
}) {
  return (
    <Popover
      label={t('paperView.title')}
      width={232}
      className={className}
      trigger={
        <>
          <Eye aria-hidden="true" className="size-4" />
          {t('paperView.button')}
          <ChevronDown aria-hidden="true" className="size-3.5" />
        </>
      }
    >
      {() => (
        <div className="grid gap-0.5">
          {ITEMS.map((item) => (
            <label
              key={item.label}
              className="flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 text-xs hover:bg-kiwi-hover"
            >
              <input
                type="checkbox"
                checked={item.on(layout)}
                onChange={(e) => onChange(item.set(e.target.checked))}
              />
              {t(item.label)}
            </label>
          ))}
          <div className="mt-1.5">
            <NumberControl
              label={t('paper.fontSize')}
              value={layout.fontSize}
              min={8}
              max={16}
              unit="pt"
              onChange={(fontSize) => onChange({ fontSize })}
            />
          </div>
          <button
            type="button"
            onClick={onMore}
            className="mt-1 rounded-md px-1.5 py-1.5 text-left font-medium text-kiwi-text text-xs underline underline-offset-2 hover:bg-kiwi-hover"
          >
            {t('paperView.more')}
          </button>
        </div>
      )}
    </Popover>
  );
}
