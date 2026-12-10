import { useMemo } from 'react';
import type { ToolInfo } from '../catalog';
import {
  buildFlashcards,
  defaultFlashcardInput,
  type FlashcardInput,
  parseFlashcards,
} from '../generators/classroomPrintables';
import { DocPreview } from '../ui/DocPreview';
import { ExportBar } from '../ui/ExportBar';
import { Check, Group, SmallButton, TextArea, TextInput } from '../ui/fields';
import { ToolShell } from '../ui/ToolShell';
import { useSavedState } from '../ui/useSavedState';

export default function FlashcardTool({ tool }: { tool: ToolInfo }) {
  const [input, setInput, reset] = useSavedState<FlashcardInput>(
    'flashcards',
    defaultFlashcardInput,
  );
  const set = (patch: Partial<FlashcardInput>) => setInput((p) => ({ ...p, ...patch }));
  const doc = useMemo(() => buildFlashcards(input), [input]);
  const form = (
    <Group title="Flashcards" action={<SmallButton onClick={reset}>Reset</SmallButton>}>
      <TextInput
        id="fc-title"
        label="Title"
        value={input.title}
        onChange={(v) => set({ title: v })}
      />
      <TextArea
        id="fc-cards"
        label={`Cards (${parseFlashcards(input.cards).length})`}
        rows={10}
        value={input.cards}
        onChange={(v) => set({ cards: v })}
        hint='One card per line: "front - back".'
      />
      <Check
        id="fc-duplex"
        label="Line up backs for double-sided printing"
        checked={input.doubleSided}
        onChange={(v) => set({ doubleSided: v })}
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
