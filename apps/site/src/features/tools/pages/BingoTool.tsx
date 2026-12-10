import { useMemo } from 'react';
import type { ToolInfo } from '../catalog';
import {
  type BingoInput,
  bingoItems,
  buildBingo,
  defaultBingoInput,
} from '../generators/printables';
import { newSeed } from '../generators/random';
import { DocPreview } from '../ui/DocPreview';
import { ExportBar } from '../ui/ExportBar';
import {
  Check,
  Group,
  grid2,
  NumberInput,
  Select,
  SmallButton,
  TextArea,
  TextInput,
} from '../ui/fields';
import { ToolShell } from '../ui/ToolShell';
import { useSavedState } from '../ui/useSavedState';

export default function BingoTool({ tool }: { tool: ToolInfo }) {
  const [input, setInput, reset] = useSavedState<BingoInput>('bingo', defaultBingoInput);
  const set = (patch: Partial<BingoInput>) => setInput((p) => ({ ...p, ...patch }));
  const doc = useMemo(() => buildBingo(input), [input]);
  const count = bingoItems(input.items).length;
  const fillNumbers = (max: number) =>
    set({
      items: Array.from({ length: max }, (_, i) => String(i + 1)).join('\n'),
      title: `Number Bingo 1-${max}`,
    });
  const form = (
    <Group title="Bingo cards" action={<SmallButton onClick={reset}>Reset</SmallButton>}>
      <TextInput
        id="bg-title"
        label="Title"
        value={input.title}
        onChange={(v) => set({ title: v })}
      />
      <TextArea
        id="bg-items"
        label={`Words or numbers (${count})`}
        value={input.items}
        rows={8}
        onChange={(v) => set({ items: v })}
        hint="One per line (or separated by commas). Duplicates are removed."
      />
      <div className="flex flex-wrap gap-2">
        <SmallButton onClick={() => fillNumbers(50)}>Numbers 1-50</SmallButton>
        <SmallButton onClick={() => fillNumbers(75)}>Numbers 1-75</SmallButton>
        <SmallButton onClick={() => fillNumbers(90)}>Numbers 1-90</SmallButton>
      </div>
      <div className={grid2}>
        <Select
          id="bg-size"
          label="Card size"
          value={String(input.size) as '3' | '4' | '5'}
          onChange={(v) => set({ size: Number(v) as 3 | 4 | 5 })}
          options={[
            ['5', '5 x 5'],
            ['4', '4 x 4'],
            ['3', '3 x 3'],
          ]}
        />
        <NumberInput
          id="bg-cards"
          label="Number of cards"
          value={input.cards}
          min={1}
          max={60}
          onChange={(v) => set({ cards: v })}
        />
      </div>
      {input.size !== 4 ? (
        <Check
          id="bg-free"
          label="FREE space in the centre"
          checked={input.freeSpace}
          onChange={(v) => set({ freeSpace: v })}
        />
      ) : null}
      <Check
        id="bg-caller"
        label="Add caller sheet"
        checked={input.callerSheet}
        onChange={(v) => set({ callerSheet: v })}
      />
      <div>
        <SmallButton tone="primary" onClick={() => set({ seed: newSeed() })}>
          Shuffle cards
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
