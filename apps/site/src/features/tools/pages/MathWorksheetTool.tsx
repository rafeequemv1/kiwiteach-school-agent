import { useMemo } from 'react';
import type { ToolInfo } from '../catalog';
import {
  buildMathWorksheet,
  defaultMathWorksheetInput,
  type MathOp,
  type MathWorksheetInput,
  OP_LABEL,
} from '../generators/mathWorksheet';
import { newSeed } from '../generators/random';
import { DocPreview } from '../ui/DocPreview';
import { ExportBar } from '../ui/ExportBar';
import { Check, Group, grid2, NumberInput, SmallButton, TextInput } from '../ui/fields';
import { ToolShell } from '../ui/ToolShell';
import { useSavedState } from '../ui/useSavedState';

const OPS = Object.keys(OP_LABEL) as MathOp[];

export default function MathWorksheetTool({ tool }: { tool: ToolInfo }) {
  const [input, setInput, reset] = useSavedState<MathWorksheetInput>(
    'math-worksheet',
    defaultMathWorksheetInput,
  );
  const set = (patch: Partial<MathWorksheetInput>) => setInput((p) => ({ ...p, ...patch }));
  const doc = useMemo(() => buildMathWorksheet(input), [input]);
  const form = (
    <>
      <Group title="Worksheet" action={<SmallButton onClick={reset}>Reset</SmallButton>}>
        <TextInput
          id="mw-title"
          label="Title"
          value={input.title}
          onChange={(v) => set({ title: v })}
        />
        <div className="grid grid-cols-2 gap-2">
          {OPS.map((op) => (
            <Check
              key={op}
              id={`mw-op-${op}`}
              label={OP_LABEL[op]}
              checked={input.ops.includes(op)}
              onChange={(on) =>
                set({ ops: on ? [...input.ops, op] : input.ops.filter((o) => o !== op) })
              }
            />
          ))}
        </div>
        {!input.ops.length ? (
          <p className="text-xs text-amber-700">
            Pick at least one operation (addition is used until you do).
          </p>
        ) : null}
        <div className={grid2}>
          <NumberInput
            id="mw-min"
            label="Smallest number"
            value={input.min}
            min={0}
            max={100000}
            onChange={(v) => set({ min: v })}
          />
          <NumberInput
            id="mw-max"
            label="Largest number"
            value={input.max}
            min={0}
            max={100000}
            onChange={(v) => set({ max: v })}
          />
        </div>
        <div className={grid2}>
          <NumberInput
            id="mw-count"
            label="Number of problems"
            value={input.count}
            min={1}
            max={200}
            onChange={(v) => set({ count: v })}
          />
          <NumberInput
            id="mw-cols"
            label="Columns"
            value={input.columns}
            min={1}
            max={4}
            onChange={(v) => set({ columns: v })}
          />
        </div>
        <Check
          id="mw-neg"
          label="Allow negative answers in subtraction"
          checked={input.allowNegative}
          onChange={(v) => set({ allowNegative: v })}
        />
        <Check
          id="mw-key"
          label="Add answer key page"
          checked={input.includeAnswerKey}
          onChange={(v) => set({ includeAnswerKey: v })}
        />
        <div>
          <SmallButton tone="primary" onClick={() => set({ seed: newSeed() })}>
            New set of problems
          </SmallButton>
        </div>
      </Group>
    </>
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
