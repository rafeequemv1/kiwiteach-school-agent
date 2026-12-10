import { Plus, Trash2 } from 'lucide-react';
import { useMemo } from 'react';
import type { ToolInfo } from '../catalog';
import {
  buildQuestionPaper,
  defaultQuestionPaperInput,
  type PaperSectionType,
  paperTotals,
  type QuestionPaperInput,
  SECTION_TYPE_LABEL,
} from '../generators/questionPaper';
import { DocPreview } from '../ui/DocPreview';
import { ExportBar } from '../ui/ExportBar';
import {
  Check,
  Group,
  grid2,
  grid3,
  NumberInput,
  Select,
  SmallButton,
  TextArea,
  TextInput,
} from '../ui/fields';
import { ToolShell } from '../ui/ToolShell';
import { useSavedState } from '../ui/useSavedState';

const TYPE_OPTIONS = Object.entries(SECTION_TYPE_LABEL) as Array<[PaperSectionType, string]>;

export default function QuestionPaperTool({ tool }: { tool: ToolInfo }) {
  const [input, setInput, reset] = useSavedState<QuestionPaperInput>(
    'question-paper',
    defaultQuestionPaperInput,
  );
  const set = (patch: Partial<QuestionPaperInput>) => setInput((p) => ({ ...p, ...patch }));
  const setSection = (i: number, patch: Partial<QuestionPaperInput['sections'][number]>) =>
    set({ sections: input.sections.map((s, k) => (k === i ? { ...s, ...patch } : s)) });
  const totals = paperTotals(input);
  const doc = useMemo(() => buildQuestionPaper(input), [input]);

  const form = (
    <>
      <Group title="Paper header" action={<SmallButton onClick={reset}>Reset sample</SmallButton>}>
        <TextInput
          id="qp-school"
          label="School / institute"
          value={input.school}
          onChange={(v) => set({ school: v })}
        />
        <TextInput
          id="qp-exam"
          label="Exam"
          value={input.exam}
          onChange={(v) => set({ exam: v })}
        />
        <div className={grid2}>
          <TextInput
            id="qp-class"
            label="Class"
            value={input.className}
            onChange={(v) => set({ className: v })}
          />
          <TextInput
            id="qp-subject"
            label="Subject"
            value={input.subject}
            onChange={(v) => set({ subject: v })}
          />
        </div>
        <div className={grid2}>
          <TextInput
            id="qp-time"
            label="Time allowed"
            value={input.timeAllowed}
            onChange={(v) => set({ timeAllowed: v })}
          />
          <NumberInput
            id="qp-max"
            label="Maximum marks"
            value={input.maxMarks}
            min={0}
            onChange={(v) => set({ maxMarks: v })}
          />
        </div>
        <TextArea
          id="qp-instr"
          label="General instructions (one per line)"
          rows={4}
          value={input.instructions}
          onChange={(v) => set({ instructions: v })}
        />
        <Check
          id="qp-lines"
          label="Print answer lines under questions"
          checked={input.answerLines}
          onChange={(v) => set({ answerLines: v })}
        />
      </Group>

      <div
        className={`rounded-xl border p-3 text-sm ${totals.matchesMax ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-amber-300 bg-amber-50 text-amber-900'}`}
        role="status"
        data-testid="paper-total"
      >
        <b>{totals.totalMarks} marks</b> from {totals.totalQuestions} questions
        {totals.matchesMax
          ? ' - matches maximum marks.'
          : ` - maximum marks is ${input.maxMarks}. Adjust sections or maximum marks.`}
      </div>

      {input.sections.map((s, i) => (
        <Group
          key={i}
          title={s.title || `Section ${i + 1}`}
          action={
            <SmallButton
              tone="danger"
              ariaLabel={`Remove ${s.title}`}
              onClick={() => set({ sections: input.sections.filter((_, k) => k !== i) })}
            >
              <Trash2 className="h-3 w-3" />
            </SmallButton>
          }
        >
          <div className={grid2}>
            <TextInput
              id={`sec-${i}-title`}
              label="Section name"
              value={s.title}
              onChange={(v) => setSection(i, { title: v })}
            />
            <Select
              id={`sec-${i}-type`}
              label="Question type"
              value={s.type}
              options={TYPE_OPTIONS}
              onChange={(v) => setSection(i, { type: v })}
            />
          </div>
          <div className={grid3}>
            <NumberInput
              id={`sec-${i}-count`}
              label="Questions"
              value={s.count}
              min={0}
              max={100}
              onChange={(v) => setSection(i, { count: v })}
            />
            <NumberInput
              id={`sec-${i}-marks`}
              label="Marks each"
              value={s.marksEach}
              min={0}
              step={0.5}
              onChange={(v) => setSection(i, { marksEach: v })}
            />
            <NumberInput
              id={`sec-${i}-attempt`}
              label="Attempt (0 = all)"
              value={s.attempt}
              min={0}
              max={100}
              onChange={(v) => setSection(i, { attempt: v })}
            />
          </div>
          <TextArea
            id={`sec-${i}-qs`}
            label="Questions (one per line, optional)"
            rows={3}
            value={s.questions}
            onChange={(v) => setSection(i, { questions: v })}
            placeholder={
              s.type === 'mcq'
                ? 'Unit of power? (A) Joule (B) Watt (C) Newton (D) Volt'
                : 'Leave empty to print blank lines for handwritten questions'
            }
          />
        </Group>
      ))}
      <div>
        <SmallButton
          onClick={() =>
            set({
              sections: [
                ...input.sections,
                {
                  title: `Section ${String.fromCharCode(65 + input.sections.length)}`,
                  type: 'short',
                  count: 5,
                  marksEach: 2,
                  attempt: 0,
                  questions: '',
                },
              ],
            })
          }
        >
          <Plus className="inline h-3 w-3" /> Add section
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
          <ExportBar doc={doc} />
          <DocPreview doc={doc} />
        </>
      }
    />
  );
}
