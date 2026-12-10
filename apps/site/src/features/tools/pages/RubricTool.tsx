import { Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ToolInfo } from '../catalog';
import {
  buildRubric,
  defaultRubricInput,
  LEVEL_LABELS,
  type RubricInput,
} from '../generators/rubric';
import { RUBRIC_PRESETS } from '../generators/rubricPresets';
import type { RubricCriterion, RubricPresetId } from '../generators/rubricTypes';
import { DocPreview } from '../ui/DocPreview';
import { ExportBar } from '../ui/ExportBar';
import { Group, grid2, NumberInput, Select, SmallButton, TextArea, TextInput } from '../ui/fields';
import { ToolShell } from '../ui/ToolShell';
import { useSavedState } from '../ui/useSavedState';

const PRESET_OPTIONS = (Object.keys(RUBRIC_PRESETS) as RubricPresetId[]).map(
  (k) => [k, RUBRIC_PRESETS[k].label] as [RubricPresetId, string],
);
const TIER_NAMES = ['Strongest level', 'Second level', 'Third level', 'Lowest level'];

export default function RubricTool({ tool }: { tool: ToolInfo }) {
  const [preset, setPreset] = useState<RubricPresetId>('essay');
  const [input, setInput] = useSavedState<RubricInput>('rubric', () => defaultRubricInput('essay'));
  const set = (patch: Partial<RubricInput>) => setInput((p) => ({ ...p, ...patch }));
  const setC = (i: number, patch: Partial<RubricCriterion>) =>
    set({ criteria: input.criteria.map((c, k) => (k === i ? { ...c, ...patch } : c)) });
  const doc = useMemo(() => buildRubric(input), [input]);

  const form = (
    <>
      <Group title="Template">
        <Select
          id="rb-preset"
          label="Task type"
          value={preset}
          options={PRESET_OPTIONS}
          onChange={(v) => {
            setPreset(v);
            const base = defaultRubricInput(v);
            setInput((p) => ({
              ...base,
              className: p.className,
              levels: p.levels,
              levelLabels: p.levelLabels,
              maxPointsPerCriterion: p.maxPointsPerCriterion,
            }));
          }}
          hint="Choosing a task type replaces the criteria below."
        />
        <TextInput
          id="rb-title"
          label="Rubric title"
          value={input.title}
          onChange={(v) => set({ title: v })}
        />
        <TextInput
          id="rb-class"
          label="Class (optional)"
          value={input.className}
          onChange={(v) => set({ className: v })}
        />
        <div className={grid2}>
          <Select
            id="rb-levels"
            label="Levels"
            value={String(input.levels) as '3' | '4' | '5'}
            options={[
              ['3', '3 levels'],
              ['4', '4 levels'],
              ['5', '5 levels'],
            ]}
            onChange={(v) => {
              const levels = Number(v) as 3 | 4 | 5;
              set({
                levels,
                levelLabels: [...LEVEL_LABELS[levels]],
                maxPointsPerCriterion: levels,
              });
            }}
          />
          <NumberInput
            id="rb-points"
            label="Points for top level"
            value={input.maxPointsPerCriterion}
            min={1}
            max={100}
            onChange={(v) => set({ maxPointsPerCriterion: v })}
          />
        </div>
        <div className={grid2}>
          {Array.from({ length: input.levels }, (_, i) => (
            <TextInput
              key={i}
              id={`rb-level-${i}`}
              label={`Level ${i + 1} name`}
              value={input.levelLabels[i] || ''}
              onChange={(v) =>
                set({
                  levelLabels: Array.from({ length: input.levels }, (_, k) =>
                    k === i ? v : input.levelLabels[k] || LEVEL_LABELS[input.levels][k],
                  ),
                })
              }
            />
          ))}
        </div>
      </Group>
      {input.criteria.map((c, i) => (
        <Group
          key={i}
          title={c.name || `Criterion ${i + 1}`}
          action={
            <SmallButton
              tone="danger"
              ariaLabel={`Remove ${c.name}`}
              onClick={() => set({ criteria: input.criteria.filter((_, k) => k !== i) })}
            >
              <Trash2 className="h-3 w-3" />
            </SmallButton>
          }
        >
          <div className={grid2}>
            <TextInput
              id={`c-${i}-name`}
              label="Criterion"
              value={c.name}
              onChange={(v) => setC(i, { name: v })}
            />
            <NumberInput
              id={`c-${i}-w`}
              label="Weight"
              value={c.weight}
              min={0.5}
              max={5}
              step={0.5}
              onChange={(v) => setC(i, { weight: v })}
            />
          </div>
          {c.tiers.map((t, k) => (
            <TextArea
              key={k}
              id={`c-${i}-t-${k}`}
              label={TIER_NAMES[k]}
              rows={2}
              value={t}
              onChange={(v) =>
                setC(i, {
                  tiers: c.tiers.map((x, j) => (j === k ? v : x)) as RubricCriterion['tiers'],
                })
              }
            />
          ))}
        </Group>
      ))}
      <div>
        <SmallButton
          onClick={() =>
            set({
              criteria: [
                ...input.criteria,
                {
                  name: 'New criterion',
                  weight: 1,
                  tiers: [
                    'Fully meets the expectation.',
                    'Mostly meets the expectation.',
                    'Partly meets the expectation.',
                    'Does not yet meet the expectation.',
                  ],
                },
              ],
            })
          }
        >
          <Plus className="inline h-3 w-3" /> Add criterion
        </SmallButton>
      </div>
    </>
  );
  return (
    <ToolShell
      tool={tool}
      form={form}
      output={
        <>
          <ExportBar doc={doc} csv />
          <DocPreview doc={doc} />
        </>
      }
    />
  );
}
