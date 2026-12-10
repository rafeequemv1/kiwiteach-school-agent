import { useMemo } from 'react';
import type { ToolInfo } from '../catalog';
import {
  buildWordSearch,
  defaultWordSearchInput,
  type WordSearchInput,
  wordSearchWords,
} from '../generators/classroomPrintables';
import { newSeed } from '../generators/random';
import { DocPreview } from '../ui/DocPreview';
import { ExportBar } from '../ui/ExportBar';
import { Check, Group, NumberInput, SmallButton, TextArea, TextInput } from '../ui/fields';
import { ToolShell } from '../ui/ToolShell';
import { useSavedState } from '../ui/useSavedState';

export default function WordSearchTool({ tool }: { tool: ToolInfo }) {
  const [input, setInput, reset] = useSavedState<WordSearchInput>(
    'word-search',
    defaultWordSearchInput,
  );
  const set = (patch: Partial<WordSearchInput>) => setInput((p) => ({ ...p, ...patch }));
  const doc = useMemo(() => buildWordSearch(input), [input]);
  const form = (
    <Group title="Word search" action={<SmallButton onClick={reset}>Reset</SmallButton>}>
      <TextInput
        id="ws-title"
        label="Title"
        value={input.title}
        onChange={(v) => set({ title: v })}
      />
      <TextArea
        id="ws-words"
        label={`Words (${wordSearchWords(input.words).length})`}
        rows={8}
        value={input.words}
        onChange={(v) => set({ words: v })}
        hint="One word per line. Spaces and punctuation are removed."
      />
      <NumberInput
        id="ws-size"
        label="Grid size (6-20)"
        value={input.size}
        min={6}
        max={20}
        onChange={(v) => set({ size: v })}
      />
      <Check
        id="ws-diag"
        label="Diagonal words"
        checked={input.diagonal}
        onChange={(v) => set({ diagonal: v })}
      />
      <Check
        id="ws-back"
        label="Backwards words (harder)"
        checked={input.backwards}
        onChange={(v) => set({ backwards: v })}
      />
      <Check
        id="ws-key"
        label="Add answer key page"
        checked={input.includeAnswerKey}
        onChange={(v) => set({ includeAnswerKey: v })}
      />
      <div>
        <SmallButton tone="primary" onClick={() => set({ seed: newSeed() })}>
          New puzzle
        </SmallButton>
      </div>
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
