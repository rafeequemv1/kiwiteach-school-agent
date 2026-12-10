import { useMemo } from 'react';
import type { ToolInfo } from '../catalog';
import {
  buildCrossword,
  type CrosswordInput,
  defaultCrosswordInput,
  parseCrossword,
} from '../generators/classroomPrintables';
import { DocPreview } from '../ui/DocPreview';
import { ExportBar } from '../ui/ExportBar';
import { Check, Group, SmallButton, TextArea, TextInput } from '../ui/fields';
import { ToolShell } from '../ui/ToolShell';
import { useSavedState } from '../ui/useSavedState';

export default function CrosswordTool({ tool }: { tool: ToolInfo }) {
  const [input, setInput, reset] = useSavedState<CrosswordInput>(
    'crossword',
    defaultCrosswordInput,
  );
  const set = (patch: Partial<CrosswordInput>) => setInput((p) => ({ ...p, ...patch }));
  const doc = useMemo(() => buildCrossword(input), [input]);
  const form = (
    <Group title="Crossword" action={<SmallButton onClick={reset}>Reset</SmallButton>}>
      <TextInput
        id="cw-title"
        label="Title"
        value={input.title}
        onChange={(v) => set({ title: v })}
      />
      <TextArea
        id="cw-entries"
        label={`Words and clues (${parseCrossword(input.entries).length})`}
        rows={10}
        value={input.entries}
        onChange={(v) => set({ entries: v })}
        hint='One per line: "word - clue". Words that share letters link up best.'
      />
      <Check
        id="cw-key"
        label="Add answer key page"
        checked={input.includeAnswerKey}
        onChange={(v) => set({ includeAnswerKey: v })}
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
