import { useMemo } from 'react';
import type { ToolInfo } from '../catalog';
import {
  buildNameTags,
  defaultNameTagInput,
  type NameTagInput,
} from '../generators/classroomPrintables';
import { DocPreview } from '../ui/DocPreview';
import { ExportBar } from '../ui/ExportBar';
import { Group, Select, SmallButton, TextArea, TextInput } from '../ui/fields';
import { ToolShell } from '../ui/ToolShell';
import { useSavedState } from '../ui/useSavedState';

export default function NameTagTool({ tool }: { tool: ToolInfo }) {
  const [input, setInput, reset] = useSavedState<NameTagInput>('name-tags', defaultNameTagInput);
  const set = (patch: Partial<NameTagInput>) => setInput((p) => ({ ...p, ...patch }));
  const doc = useMemo(() => buildNameTags(input), [input]);
  const form = (
    <Group title="Name tags" action={<SmallButton onClick={reset}>Reset</SmallButton>}>
      <Select
        id="nt-style"
        label="Type"
        value={input.style}
        onChange={(v) => set({ style: v })}
        options={[
          ['tags', 'Name tags (10 per page)'],
          ['desk', 'Desk name cards (4 per page, large)'],
        ]}
      />
      <TextArea
        id="nt-names"
        label="Names (one per line)"
        rows={10}
        value={input.names}
        onChange={(v) => set({ names: v })}
      />
      <TextInput
        id="nt-sub"
        label="Second line (optional)"
        value={input.subtitle}
        onChange={(v) => set({ subtitle: v })}
        hint="For example the class or school name."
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
