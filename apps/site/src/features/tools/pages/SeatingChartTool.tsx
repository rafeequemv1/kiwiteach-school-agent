import { useMemo } from 'react';
import type { ToolInfo } from '../catalog';
import {
  buildSeatingChart,
  defaultSeatingInput,
  type SeatingInput,
} from '../generators/classroomPrintables';
import { newSeed } from '../generators/random';
import { DocPreview } from '../ui/DocPreview';
import { ExportBar } from '../ui/ExportBar';
import { Group, grid2, NumberInput, Select, SmallButton, TextArea, TextInput } from '../ui/fields';
import { ToolShell } from '../ui/ToolShell';
import { useSavedState } from '../ui/useSavedState';

export default function SeatingChartTool({ tool }: { tool: ToolInfo }) {
  const [input, setInput, reset] = useSavedState<SeatingInput>(
    'seating-chart',
    defaultSeatingInput,
  );
  const set = (patch: Partial<SeatingInput>) => setInput((p) => ({ ...p, ...patch }));
  const doc = useMemo(() => buildSeatingChart(input), [input]);
  const form = (
    <Group title="Seating chart" action={<SmallButton onClick={reset}>Reset</SmallButton>}>
      <TextInput
        id="sc-title"
        label="Title"
        value={input.title}
        onChange={(v) => set({ title: v })}
      />
      <TextArea
        id="sc-names"
        label="Students (one per line)"
        rows={10}
        value={input.names}
        onChange={(v) => set({ names: v })}
      />
      <div className={grid2}>
        <NumberInput
          id="sc-rows"
          label="Rows of desks"
          value={input.rows}
          min={1}
          max={12}
          onChange={(v) => set({ rows: v })}
        />
        <NumberInput
          id="sc-cols"
          label="Desks per row"
          value={input.columns}
          min={1}
          max={10}
          onChange={(v) => set({ columns: v })}
        />
      </div>
      <Select
        id="sc-order"
        label="Order"
        value={input.order}
        onChange={(v) => set({ order: v })}
        options={[
          ['list', 'As typed'],
          ['alpha', 'Alphabetical'],
          ['random', 'Random'],
        ]}
      />
      {input.order === 'random' ? (
        <div>
          <SmallButton tone="primary" onClick={() => set({ seed: newSeed() })}>
            Shuffle again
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
