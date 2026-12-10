import { useMemo } from 'react';
import type { ToolInfo } from '../catalog';
import {
  buildTimesTables,
  defaultTimesTablesInput,
  type TimesTablesInput,
} from '../generators/numberCharts';
import { newSeed } from '../generators/random';
import { DocPreview } from '../ui/DocPreview';
import { ExportBar } from '../ui/ExportBar';
import { Check, Group, grid3, NumberInput, Select, SmallButton } from '../ui/fields';
import { ToolShell } from '../ui/ToolShell';
import { useSavedState } from '../ui/useSavedState';

export default function TimesTablesTool({ tool }: { tool: ToolInfo }) {
  const [input, setInput, reset] = useSavedState<TimesTablesInput>(
    'times-tables',
    defaultTimesTablesInput,
  );
  const set = (patch: Partial<TimesTablesInput>) => setInput((p) => ({ ...p, ...patch }));
  const doc = useMemo(() => buildTimesTables(input), [input]);
  const form = (
    <Group title="Multiplication tables" action={<SmallButton onClick={reset}>Reset</SmallButton>}>
      <Select
        id="tt-mode"
        label="What to make"
        value={input.mode}
        onChange={(v) => set({ mode: v })}
        options={[
          ['tables', 'Tables chart (2 x 1 = 2 ...)'],
          ['grid', 'Multiplication grid (square chart)'],
          ['practice', 'Practice worksheet with answer key'],
        ]}
      />
      <div className={grid3}>
        <NumberInput
          id="tt-from"
          label="From table"
          value={input.from}
          min={1}
          max={50}
          onChange={(v) => set({ from: v })}
        />
        <NumberInput
          id="tt-to"
          label="To table"
          value={input.to}
          min={1}
          max={50}
          onChange={(v) => set({ to: v })}
        />
        <NumberInput
          id="tt-upto"
          label="Multiply up to"
          value={input.upTo}
          min={1}
          max={20}
          onChange={(v) => set({ upTo: v })}
        />
      </div>
      {input.mode === 'practice' ? (
        <>
          <NumberInput
            id="tt-count"
            label="Number of questions"
            value={input.practiceCount}
            min={1}
            max={100}
            onChange={(v) => set({ practiceCount: v })}
          />
          <Check
            id="tt-key"
            label="Add answer key page"
            checked={input.includeAnswerKey}
            onChange={(v) => set({ includeAnswerKey: v })}
          />
          <div>
            <SmallButton tone="primary" onClick={() => set({ seed: newSeed() })}>
              New set of questions
            </SmallButton>
          </div>
        </>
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
