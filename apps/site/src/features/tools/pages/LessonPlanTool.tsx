import { useMemo } from 'react';
import type { ToolInfo } from '../catalog';
import {
  buildLessonPlan,
  defaultLessonPlanInput,
  LESSON_MODELS,
  type LessonModel,
  type LessonPlanInput,
  suggestObjectives,
} from '../generators/lessonPlan';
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

const MODEL_OPTIONS = (Object.keys(LESSON_MODELS) as LessonModel[]).map(
  (k) => [k, LESSON_MODELS[k].label] as [LessonModel, string],
);

export default function LessonPlanTool({ tool }: { tool: ToolInfo }) {
  const [input, setInput, reset] = useSavedState<LessonPlanInput>(
    'lesson-plan',
    defaultLessonPlanInput,
  );
  const set = (patch: Partial<LessonPlanInput>) => setInput((p) => ({ ...p, ...patch }));
  const doc = useMemo(() => buildLessonPlan(input), [input]);
  const form = (
    <>
      <Group title="Lesson" action={<SmallButton onClick={reset}>Reset sample</SmallButton>}>
        <TextInput
          id="lp-topic"
          label="Topic"
          value={input.topic}
          onChange={(v) => set({ topic: v })}
        />
        <div className={grid2}>
          <TextInput
            id="lp-subject"
            label="Subject"
            value={input.subject}
            onChange={(v) => set({ subject: v })}
          />
          <TextInput
            id="lp-class"
            label="Class"
            value={input.className}
            onChange={(v) => set({ className: v })}
          />
        </div>
        <div className={grid2}>
          <NumberInput
            id="lp-duration"
            label="Lesson length (minutes)"
            value={input.durationMinutes}
            min={10}
            max={180}
            onChange={(v) => set({ durationMinutes: v })}
          />
          <TextInput
            id="lp-teacher"
            label="Teacher (optional)"
            value={input.teacher}
            onChange={(v) => set({ teacher: v })}
          />
        </div>
        <Select
          id="lp-model"
          label="Teaching model"
          value={input.model}
          options={MODEL_OPTIONS}
          onChange={(v) => set({ model: v })}
        />
      </Group>
      <Group
        title="Objectives and resources"
        action={
          <SmallButton
            onClick={() => set({ objectives: suggestObjectives(input.topic).join('\n') })}
          >
            Suggest objectives
          </SmallButton>
        }
      >
        <TextArea
          id="lp-objectives"
          label="Learning objectives (one per line)"
          rows={4}
          value={input.objectives}
          onChange={(v) => set({ objectives: v })}
        />
        <TextArea
          id="lp-prior"
          label="Prior knowledge"
          rows={2}
          value={input.priorKnowledge}
          onChange={(v) => set({ priorKnowledge: v })}
        />
        <TextArea
          id="lp-materials"
          label="Materials (comma or line separated)"
          rows={2}
          value={input.materials}
          onChange={(v) => set({ materials: v })}
        />
        <TextArea
          id="lp-homework"
          label="Homework"
          rows={2}
          value={input.homework}
          onChange={(v) => set({ homework: v })}
        />
        <Check
          id="lp-diff"
          label="Include differentiation (support and stretch)"
          checked={input.includeDifferentiation}
          onChange={(v) => set({ includeDifferentiation: v })}
        />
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
