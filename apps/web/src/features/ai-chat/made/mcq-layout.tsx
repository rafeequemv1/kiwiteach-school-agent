import type { PaperLayout } from '@kiwiteach/shared';
import { type MessageKey, t } from '../../../i18n';
import {
  NumberControl,
  PanelGroup,
  SelectControl,
  TextControl,
  ToggleControl,
} from '../../class-tests/print/panel-controls';

const opts = <V extends string>(values: readonly V[], prefix: string) =>
  values.map((value) => ({ value, label: t(`${prefix}.${value}` as MessageKey) }));

export interface McqOptions {
  subject: string;
  instructions: boolean;
}

/** The class-test layout panel's controls that suit an MCQ paper the assistant wrote. */
export function McqLayoutPanel({
  layout,
  onLayout,
  options,
  onOptions,
}: {
  layout: PaperLayout;
  onLayout: (patch: Partial<PaperLayout>) => void;
  options: McqOptions;
  onOptions: (patch: Partial<McqOptions>) => void;
}) {
  return (
    <div className="grid items-start gap-5 rounded-xl border border-kiwi-border bg-kiwi-surface p-3 sm:grid-cols-2">
      <PanelGroup title={t('paper.formatting')}>
        <SelectControl
          label={t('paper.columns')}
          value={String(layout.columns) as '1' | '2'}
          options={opts(['1', '2'] as const, 'paper.columns')}
          onChange={(c) => onLayout({ columns: c === '1' ? 1 : 2 })}
        />
        <SelectControl
          label={t('paper.size')}
          value={layout.paperSize}
          options={opts(['a4', 'letter'] as const, 'paper.size')}
          onChange={(paperSize) => onLayout({ paperSize })}
        />
        <SelectControl
          label={t('paper.font')}
          value={layout.font}
          options={opts(
            ['times', 'helvetica', 'computer-modern', 'georgia', 'lato'] as const,
            'paper.font',
          )}
          onChange={(font) => onLayout({ font })}
        />
        <NumberControl
          label={t('paper.fontSize')}
          value={layout.fontSize}
          min={8}
          max={16}
          unit="pt"
          onChange={(fontSize) => onLayout({ fontSize })}
        />
        <NumberControl
          label={t('paper.lineSpacing')}
          value={layout.lineHeight}
          min={1}
          max={2.5}
          step={0.05}
          onChange={(lineHeight) => onLayout({ lineHeight })}
        />
        <ToggleControl
          label={t('paper.answerKeyToggle')}
          checked={layout.answerKey}
          onChange={(answerKey) => onLayout({ answerKey })}
        />
        <ToggleControl
          label={t('paper.explanationsToggle')}
          checked={layout.explanations}
          onChange={(explanations) => onLayout({ explanations })}
        />
        <ToggleControl
          label={t('mcq.instructionsToggle')}
          checked={options.instructions}
          onChange={(instructions) => onOptions({ instructions })}
        />
        <ToggleControl
          label={t('paper.pageNumbers')}
          checked={layout.pageNumbers}
          onChange={(pageNumbers) => onLayout({ pageNumbers })}
        />
      </PanelGroup>
      <PanelGroup title={t('paper.header')}>
        <TextControl
          label={t('paper.examName')}
          value={layout.examName}
          maxLength={200}
          onChange={(examName) => onLayout({ examName })}
        />
        <div className="grid grid-cols-2 gap-2">
          <TextControl
            label={t('paper.className')}
            value={layout.className}
            maxLength={100}
            onChange={(className) => onLayout({ className })}
          />
          <TextControl
            label={t('skills.subjectField')}
            value={options.subject}
            maxLength={100}
            onChange={(subject) => onOptions({ subject })}
          />
          <TextControl
            label={t('paper.durationField')}
            value={layout.duration}
            maxLength={60}
            placeholder={t('paper.durationHint')}
            onChange={(duration) => onLayout({ duration })}
          />
          <TextControl
            label={t('paper.maxMarksField')}
            value={layout.maxMarks}
            maxLength={20}
            onChange={(maxMarks) => onLayout({ maxMarks })}
          />
          <TextControl
            label={t('paper.dateField')}
            value={layout.date}
            maxLength={60}
            onChange={(date) => onLayout({ date })}
          />
        </div>
      </PanelGroup>
    </div>
  );
}
