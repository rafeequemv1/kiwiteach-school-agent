import { useMemo } from 'react';
import type { ToolInfo } from '../catalog';
import { buildTenFrames, defaultTenFrameInput, type TenFrameInput } from '../generators/printables';
import { newSeed } from '../generators/random';
import { DocPreview } from '../ui/DocPreview';
import { ExportBar } from '../ui/ExportBar';
import { Group, NumberInput, Select, SmallButton } from '../ui/fields';
import { ToolShell } from '../ui/ToolShell';
import { useSavedState } from '../ui/useSavedState';

export default function TenFrameTool({ tool }: { tool: ToolInfo }) {
  const [input, setInput, reset] = useSavedState<TenFrameInput>('ten-frames', defaultTenFrameInput);
  const set = (patch: Partial<TenFrameInput>) => setInput((p) => ({ ...p, ...patch }));
  const doc = useMemo(() => buildTenFrames(input), [input]);
  const form = (
    <Group title="Ten frames" action={<SmallButton onClick={reset}>Reset</SmallButton>}>
      <Select
        id="tf-mode"
        label="Type"
        value={input.mode}
        onChange={(v) => set({ mode: v })}
        options={[
          ['blank', 'Blank ten frames (for counters)'],
          ['filled', '"How many?" worksheet with dots'],
        ]}
      />
      <NumberInput
        id="tf-count"
        label="Number of frames"
        value={input.count}
        min={1}
        max={24}
        onChange={(v) => set({ count: v })}
      />
      {input.mode === 'filled' ? (
        <div>
          <SmallButton tone="primary" onClick={() => set({ seed: newSeed() })}>
            New set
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
