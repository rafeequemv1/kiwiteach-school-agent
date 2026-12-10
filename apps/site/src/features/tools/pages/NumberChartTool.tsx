import { useMemo } from 'react';
import type { ToolInfo } from '../catalog';
import {
  buildNumberChart,
  defaultNumberChartInput,
  type NumberChartInput,
} from '../generators/numberCharts';
import { newSeed } from '../generators/random';
import { DocPreview } from '../ui/DocPreview';
import { ExportBar } from '../ui/ExportBar';
import { Check, Group, grid3, NumberInput, Select, SmallButton, TextInput } from '../ui/fields';
import { ToolShell } from '../ui/ToolShell';
import { useSavedState } from '../ui/useSavedState';

const PRESETS: Array<[string, Partial<NumberChartInput>]> = [
  ['1-100', { start: 1, end: 100, columns: 10, title: 'Hundred Chart (1-100)' }],
  ['0-99', { start: 0, end: 99, columns: 10, title: 'Number Chart (0-99)' }],
  ['1-120', { start: 1, end: 120, columns: 10, title: 'Number Chart (1-120)' }],
  ['101-200', { start: 101, end: 200, columns: 10, title: 'Number Chart (101-200)' }],
];

export default function NumberChartTool({ tool }: { tool: ToolInfo }) {
  const [input, setInput, reset] = useSavedState<NumberChartInput>(
    'number-chart',
    defaultNumberChartInput,
  );
  const set = (patch: Partial<NumberChartInput>) => setInput((p) => ({ ...p, ...patch }));
  const doc = useMemo(() => buildNumberChart(input), [input]);
  const form = (
    <Group title="Number chart" action={<SmallButton onClick={reset}>Reset</SmallButton>}>
      <div className="flex flex-wrap gap-2">
        {PRESETS.map(([label, p]) => (
          <SmallButton key={label} onClick={() => set(p)}>
            {label}
          </SmallButton>
        ))}
      </div>
      <TextInput
        id="nc-title"
        label="Title"
        value={input.title}
        onChange={(v) => set({ title: v })}
      />
      <div className={grid3}>
        <NumberInput
          id="nc-start"
          label="Start"
          value={input.start}
          min={0}
          max={10000}
          onChange={(v) => set({ start: v })}
        />
        <NumberInput
          id="nc-end"
          label="End"
          value={input.end}
          min={0}
          max={10400}
          onChange={(v) => set({ end: v })}
          hint="Up to 400 numbers."
        />
        <NumberInput
          id="nc-cols"
          label="Columns"
          value={input.columns}
          min={2}
          max={15}
          onChange={(v) => set({ columns: v })}
        />
      </div>
      <Select
        id="nc-blanks"
        label="Missing numbers (for practice)"
        value={input.blanks}
        onChange={(v) => set({ blanks: v })}
        options={[
          ['none', 'None: full chart'],
          ['random', 'Random blanks'],
          ['evens', 'Even numbers blank'],
          ['odds', 'Odd numbers blank'],
          ['all', 'All blank (write 1-100)'],
        ]}
      />
      {input.blanks === 'random' ? (
        <NumberInput
          id="nc-share"
          label="Percent blank"
          value={Math.round(input.blankShare * 100)}
          min={5}
          max={95}
          onChange={(v) => set({ blankShare: v / 100 })}
        />
      ) : null}
      {input.blanks !== 'none' ? (
        <Check
          id="nc-key"
          label="Add answer key page"
          checked={input.includeAnswerKey}
          onChange={(v) => set({ includeAnswerKey: v })}
        />
      ) : null}
      {input.blanks === 'random' ? (
        <div>
          <SmallButton tone="primary" onClick={() => set({ seed: newSeed() })}>
            New blanks
          </SmallButton>
        </div>
      ) : null}
    </Group>
  );
  return (
    <ToolShell
      tool={tool}
      form={form}
      output={
        <>
          <ExportBar doc={doc} />
          <DocPreview doc={doc} />
        </>
      }
    />
  );
}
