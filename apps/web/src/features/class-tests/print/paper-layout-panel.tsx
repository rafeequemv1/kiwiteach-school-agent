import { DEFAULT_INSTRUCTIONS, type PaperLayout } from '@kiwiteach/shared';
import { useId } from 'react';
import { type MessageKey, t } from '../../../i18n';
import {
  NumberControl,
  PanelGroup,
  SelectControl,
  TextControl,
  ToggleControl,
} from './panel-controls';

type Patch = (patch: Partial<PaperLayout>) => void;

const opts = <V extends string>(values: readonly V[], prefix: string) =>
  values.map((value) => ({ value, label: t(`${prefix}.${value}` as MessageKey) }));

/** Every layout choice; each change shows on the preview at once and is saved for the test. */
export function PaperLayoutPanel({ layout, onChange }: { layout: PaperLayout; onChange: Patch }) {
  const instructionsId = useId();
  return (
    <div className="grid gap-7">
      <PanelGroup title={t('paper.formatting')}>
        <SelectControl
          label={t('paper.size')}
          value={layout.paperSize}
          options={opts(['a4', 'letter'] as const, 'paper.size')}
          onChange={(paperSize) => onChange({ paperSize })}
        />
        <SelectControl
          label={t('paper.font')}
          value={layout.font}
          options={opts(
            ['times', 'helvetica', 'computer-modern', 'georgia', 'lato'] as const,
            'paper.font',
          )}
          onChange={(font) => onChange({ font })}
        />
        <NumberControl
          label={t('paper.fontSize')}
          value={layout.fontSize}
          min={8}
          max={16}
          unit="pt"
          onChange={(fontSize) => onChange({ fontSize })}
        />
        <NumberControl
          label={t('paper.lineSpacing')}
          value={layout.lineHeight}
          min={1}
          max={2.5}
          step={0.05}
          onChange={(lineHeight) => onChange({ lineHeight })}
        />
        <SelectControl
          label={t('paper.columns')}
          value={String(layout.columns) as '1' | '2'}
          options={opts(['1', '2'] as const, 'paper.columns')}
          onChange={(v) => onChange({ columns: v === '2' ? 2 : 1 })}
        />
        <NumberControl
          label={t('paper.marginX')}
          value={layout.marginX}
          min={5}
          max={30}
          unit="mm"
          onChange={(marginX) => onChange({ marginX })}
        />
        <NumberControl
          label={t('paper.marginY')}
          value={layout.marginY}
          min={5}
          max={30}
          unit="mm"
          onChange={(marginY) => onChange({ marginY })}
        />
        <SelectControl
          label={t('paper.numbering')}
          value={layout.numbering}
          options={opts(['dot', 'q', 'paren'] as const, 'paper.numbering')}
          onChange={(numbering) => onChange({ numbering })}
        />
      </PanelGroup>

      <PanelGroup title={t('paper.header')}>
        <TextControl
          label={t('paper.examName')}
          value={layout.examName}
          maxLength={200}
          placeholder={t('paper.examNameHint')}
          onChange={(examName) => onChange({ examName })}
        />
        <div className="grid grid-cols-2 gap-2">
          <TextControl
            label={t('paper.className')}
            value={layout.className}
            maxLength={100}
            onChange={(className) => onChange({ className })}
          />
          <TextControl
            label={t('paper.dateField')}
            value={layout.date}
            maxLength={60}
            onChange={(date) => onChange({ date })}
          />
          <TextControl
            label={t('paper.durationField')}
            value={layout.duration}
            maxLength={60}
            placeholder={t('paper.durationHint')}
            onChange={(duration) => onChange({ duration })}
          />
          <TextControl
            label={t('paper.maxMarksField')}
            value={layout.maxMarks}
            maxLength={20}
            placeholder={t('paper.maxMarksHint')}
            onChange={(maxMarks) => onChange({ maxMarks })}
          />
        </div>
      </PanelGroup>

      <PanelGroup title={t('paper.content')}>
        <ToggleControl
          label={t('paper.showMarks')}
          checked={layout.showMarks}
          onChange={(showMarks) => onChange({ showMarks })}
        />
        <NumberControl
          label={t('paper.marksEach')}
          value={layout.marksPerQuestion}
          min={1}
          max={20}
          onChange={(marksPerQuestion) => onChange({ marksPerQuestion })}
        />
        <SelectControl
          label={t('paper.sections')}
          value={layout.sections}
          options={opts(['none', 'subject', 'chapter'] as const, 'paper.sections')}
          onChange={(sections) => onChange({ sections })}
        />
        <ToggleControl
          label={t('paper.pageNumbers')}
          checked={layout.pageNumbers}
          onChange={(pageNumbers) => onChange({ pageNumbers })}
        />
        <ToggleControl
          label={t('paper.answerKeyToggle')}
          checked={layout.answerKey}
          onChange={(answerKey) => onChange({ answerKey })}
        />
        <ToggleControl
          label={t('paper.explanationsToggle')}
          checked={layout.explanations}
          onChange={(explanations) => onChange({ explanations })}
        />
        <ToggleControl
          label={t('paper.omrToggle')}
          checked={layout.omrSheet}
          onChange={(omrSheet) => onChange({ omrSheet })}
        />
        <ToggleControl
          label={t('paper.gridToggle')}
          checked={layout.gridView}
          onChange={(gridView) => onChange({ gridView })}
        />
        <ToggleControl
          label={t('paper.sourceFigureToggle')}
          checked={layout.sourceFigure}
          onChange={(sourceFigure) => onChange({ sourceFigure })}
        />
        <NumberControl
          label={t('paper.answerLines')}
          value={layout.answerLines}
          min={0}
          max={20}
          onChange={(answerLines) => onChange({ answerLines })}
        />
      </PanelGroup>

      <PanelGroup title={t('paper.details')}>
        <ToggleControl
          label={t('paper.showTopic')}
          checked={layout.showTopic}
          onChange={(showTopic) => onChange({ showTopic })}
        />
        <ToggleControl
          label={t('paper.showChapter')}
          checked={layout.showChapter}
          onChange={(showChapter) => onChange({ showChapter })}
        />
        <ToggleControl
          label={t('paper.showDifficulty')}
          checked={layout.showDifficulty}
          onChange={(showDifficulty) => onChange({ showDifficulty })}
        />
        <ToggleControl
          label={t('paper.showTime')}
          checked={layout.showTime}
          onChange={(showTime) => onChange({ showTime })}
        />
        <ToggleControl
          label={t('paper.showRating')}
          checked={layout.showRating}
          onChange={(showRating) => onChange({ showRating })}
        />
      </PanelGroup>

      <PanelGroup title={t('paper.cover')}>
        <ToggleControl
          label={t('paper.coverToggle')}
          checked={layout.coverPage}
          onChange={(coverPage) => onChange({ coverPage })}
        />
        {layout.coverPage && (
          <ToggleControl
            label={t('paper.coverChaptersToggle')}
            checked={layout.coverChapters}
            onChange={(coverChapters) => onChange({ coverChapters })}
          />
        )}
        {layout.coverPage && (
          <div className="grid gap-1">
            <label
              htmlFor={instructionsId}
              className="ml-1 font-medium text-[10px] text-kiwi-muted uppercase tracking-wider"
            >
              {t('paper.instructionsField')}
            </label>
            <textarea
              id={instructionsId}
              rows={8}
              maxLength={4000}
              value={layout.instructions}
              onChange={(e) => onChange({ instructions: e.target.value })}
              className="w-full rounded-md border border-kiwi-input-border bg-kiwi-input px-3 py-2 text-xs leading-relaxed"
            />
            <p className="flex items-center justify-between gap-2 text-[11px] text-kiwi-muted">
              {t('paper.instructionsHint')}
              <button
                type="button"
                className="shrink-0 text-brand-600 hover:underline"
                onClick={() => onChange({ instructions: DEFAULT_INSTRUCTIONS })}
              >
                {t('paper.instructionsReset')}
              </button>
            </p>
          </div>
        )}
      </PanelGroup>
    </div>
  );
}
