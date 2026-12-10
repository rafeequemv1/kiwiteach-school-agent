import { useMemo } from 'react';
import type { ToolInfo } from '../catalog';
import {
  buildPlaceValueChart,
  defaultPlaceValueInput,
  type PlaceValueInput,
  type PlaceValueSystem,
} from '../generators/printables';
import { DocPreview } from '../ui/DocPreview';
import { ExportBar } from '../ui/ExportBar';
import { Group, grid3, NumberInput, Select, SmallButton, TextArea } from '../ui/fields';
import { ToolShell } from '../ui/ToolShell';
import { useSavedState } from '../ui/useSavedState';

export default function PlaceValueTool({ tool }: { tool: ToolInfo }) {
  const [input, setInput, reset] = useSavedState<PlaceValueInput>(
    'place-value',
    defaultPlaceValueInput,
  );
  const set = (patch: Partial<PlaceValueInput>) => setInput((p) => ({ ...p, ...patch }));
  const doc = useMemo(() => buildPlaceValueChart(input), [input]);
  const form = (
    <Group title="Place value chart" action={<SmallButton onClick={reset}>Reset</SmallButton>}>
      <Select<PlaceValueSystem>
        id="pv-system"
        label="Number system"
        value={input.system}
        onChange={(v) => set({ system: v })}
        options={[
          ['indian', 'Indian (lakhs, crores)'],
          ['international', 'International (thousands, millions)'],
        ]}
      />
      <div className={grid3}>
        <NumberInput
          id="pv-digits"
          label="Whole-number places"
          value={input.wholeDigits}
          min={1}
          max={9}
          onChange={(v) => set({ wholeDigits: v })}
        />
        <NumberInput
          id="pv-dec"
          label="Decimal places"
          value={input.decimals}
          min={0}
          max={3}
          onChange={(v) => set({ decimals: v })}
        />
        <NumberInput
          id="pv-blank"
          label="Blank rows"
          value={input.blankRows}
          min={0}
          max={20}
          onChange={(v) => set({ blankRows: v })}
        />
      </div>
      <TextArea
        id="pv-numbers"
        label="Numbers to place (one per line)"
        value={input.numbers}
        rows={4}
        onChange={(v) => set({ numbers: v })}
        hint="Commas are ignored, so 12,34,567 and 1,234,567 both work. Leave empty for a blank chart."
      />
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
