import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ToolInfo } from '../catalog';
import { OPTION_LETTERS } from '../doc/toolDoc';
import {
  buildMcqQuiz,
  buildMcqTemplate,
  defaultMcqInput,
  type McqQuizInput,
  parseMcqText,
} from '../generators/mcqQuiz';
import { newSeed } from '../generators/random';
import { DocPreview } from '../ui/DocPreview';
import { ExportBar } from '../ui/ExportBar';
import {
  Check,
  Group,
  grid2,
  grid3,
  NumberInput,
  SmallButton,
  TextArea,
  TextInput,
} from '../ui/fields';
import { ToolShell } from '../ui/ToolShell';
import { useSavedState } from '../ui/useSavedState';

export default function McqQuizTool({ tool }: { tool: ToolInfo }) {
  const [input, setInput, reset] = useSavedState<McqQuizInput>('mcq', defaultMcqInput);
  const [mode, setMode] = useState<'quiz' | 'template'>('quiz');
  const [template, setTemplate] = useState({
    count: 20,
    optionCount: 4,
    title: 'Multiple Choice Questions',
  });
  const [paste, setPaste] = useState('');
  const [pasteMsg, setPasteMsg] = useState('');
  const set = (patch: Partial<McqQuizInput>) => setInput((p) => ({ ...p, ...patch }));
  const setQ = (i: number, patch: Partial<McqQuizInput['questions'][number]>) =>
    set({ questions: input.questions.map((q, k) => (k === i ? { ...q, ...patch } : q)) });
  const move = (i: number, d: -1 | 1) => {
    const qs = input.questions.slice();
    const j = i + d;
    if (j < 0 || j >= qs.length) return;
    [qs[i], qs[j]] = [qs[j], qs[i]];
    set({ questions: qs });
  };

  const doc = useMemo(
    () => (mode === 'quiz' ? buildMcqQuiz(input) : buildMcqTemplate(template)),
    [mode, input, template],
  );

  const form = (
    <>
      <div
        className="flex rounded-lg border border-zinc-300 bg-white p-1 text-sm font-semibold"
        role="tablist"
      >
        {(['quiz', 'template'] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => setMode(m)}
            className={`flex-1 rounded-md px-3 py-1.5 ${mode === m ? 'bg-indigo-600 text-white' : 'text-zinc-700'}`}
          >
            {m === 'quiz' ? 'Quiz with answer key' : 'Blank MCQ template'}
          </button>
        ))}
      </div>
      {mode === 'template' ? (
        <Group title="Template">
          <TextInput
            id="tpl-title"
            label="Title"
            value={template.title}
            onChange={(v) => setTemplate((t) => ({ ...t, title: v }))}
          />
          <div className={grid2}>
            <NumberInput
              id="tpl-count"
              label="Questions"
              value={template.count}
              min={1}
              max={100}
              onChange={(v) => setTemplate((t) => ({ ...t, count: v }))}
            />
            <NumberInput
              id="tpl-options"
              label="Options each"
              value={template.optionCount}
              min={2}
              max={6}
              onChange={(v) => setTemplate((t) => ({ ...t, optionCount: v }))}
            />
          </div>
        </Group>
      ) : (
        <>
          <Group
            title="Quiz details"
            action={<SmallButton onClick={reset}>Reset sample</SmallButton>}
          >
            <TextInput
              id="mcq-title"
              label="Quiz title"
              value={input.title}
              onChange={(v) => set({ title: v })}
            />
            <TextInput
              id="mcq-school"
              label="School (optional)"
              value={input.school}
              onChange={(v) => set({ school: v })}
            />
            <div className={grid3}>
              <TextInput
                id="mcq-class"
                label="Class"
                value={input.className}
                onChange={(v) => set({ className: v })}
              />
              <TextInput
                id="mcq-subject"
                label="Subject"
                value={input.subject}
                onChange={(v) => set({ subject: v })}
              />
              <NumberInput
                id="mcq-time"
                label="Time (min)"
                value={input.timeMinutes}
                min={0}
                onChange={(v) => set({ timeMinutes: v })}
              />
            </div>
            <div className={grid2}>
              <NumberInput
                id="mcq-marks"
                label="Marks per question"
                value={input.marksPerQuestion}
                min={0}
                step={0.5}
                onChange={(v) => set({ marksPerQuestion: v })}
              />
              <NumberInput
                id="mcq-neg"
                label="Negative marks"
                value={input.negativeMarks}
                min={0}
                step={0.25}
                onChange={(v) => set({ negativeMarks: v })}
              />
            </div>
            <TextArea
              id="mcq-instr"
              label="Instructions"
              rows={2}
              value={input.instructions}
              onChange={(v) => set({ instructions: v })}
            />
            <Check
              id="mcq-shuffle-q"
              label="Shuffle question order"
              checked={input.shuffleQuestions}
              onChange={(v) => set({ shuffleQuestions: v })}
            />
            <Check
              id="mcq-shuffle-o"
              label="Shuffle options"
              checked={input.shuffleOptions}
              onChange={(v) => set({ shuffleOptions: v })}
            />
            <Check
              id="mcq-key"
              label="Add answer key page"
              checked={input.includeAnswerKey}
              onChange={(v) => set({ includeAnswerKey: v })}
            />
            {input.shuffleQuestions || input.shuffleOptions ? (
              <div>
                <SmallButton onClick={() => set({ seed: newSeed() })}>
                  New shuffle (another set)
                </SmallButton>
              </div>
            ) : null}
          </Group>

          <Group title="Paste questions (optional)">
            <TextArea
              id="mcq-paste"
              label="Paste from Word or a document"
              rows={5}
              value={paste}
              onChange={setPaste}
              placeholder={
                '1. What is the SI unit of force?\nA) Joule  B) Newton  C) Watt  D) Pascal\nAnswer: B'
              }
            />
            <div className="flex flex-wrap items-center gap-2">
              <SmallButton
                tone="primary"
                onClick={() => {
                  const parsed = parseMcqText(paste);
                  if (!parsed.length) {
                    setPasteMsg('No questions found. Check the format shown above.');
                    return;
                  }
                  set({ questions: [...input.questions.filter((q) => q.text.trim()), ...parsed] });
                  setPasteMsg(`Added ${parsed.length} question${parsed.length === 1 ? '' : 's'}.`);
                  setPaste('');
                }}
              >
                Add pasted questions
              </SmallButton>
              <SmallButton tone="danger" onClick={() => set({ questions: [] })}>
                Clear all questions
              </SmallButton>
              <span className="text-xs text-zinc-600" role="status">
                {pasteMsg}
              </span>
            </div>
          </Group>

          <Group
            title={`Questions (${input.questions.length})`}
            action={
              <SmallButton
                onClick={() =>
                  set({
                    questions: [
                      ...input.questions,
                      { text: '', options: ['', '', '', ''], answer: 0 },
                    ],
                  })
                }
              >
                <Plus className="inline h-3 w-3" /> Add
              </SmallButton>
            }
          >
            {input.questions.map((q, i) => (
              <div key={i} className="rounded-lg border border-zinc-200 p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-zinc-500">Question {i + 1}</span>
                  <span className="flex gap-1">
                    <SmallButton
                      ariaLabel={`Move question ${i + 1} up`}
                      onClick={() => move(i, -1)}
                    >
                      <ArrowUp className="h-3 w-3" />
                    </SmallButton>
                    <SmallButton
                      ariaLabel={`Move question ${i + 1} down`}
                      onClick={() => move(i, 1)}
                    >
                      <ArrowDown className="h-3 w-3" />
                    </SmallButton>
                    <SmallButton
                      ariaLabel={`Delete question ${i + 1}`}
                      tone="danger"
                      onClick={() => set({ questions: input.questions.filter((_, k) => k !== i) })}
                    >
                      <Trash2 className="h-3 w-3" />
                    </SmallButton>
                  </span>
                </div>
                <TextArea
                  id={`q-${i}`}
                  label="Question"
                  rows={2}
                  value={q.text}
                  onChange={(v) => setQ(i, { text: v })}
                />
                <div className="mt-2 grid gap-2">
                  {q.options.map((o, k) => (
                    <div key={k} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name={`ans-${i}`}
                        aria-label={`Option ${OPTION_LETTERS[k]} is correct`}
                        checked={q.answer === k}
                        onChange={() => setQ(i, { answer: k })}
                        className="h-4 w-4 text-emerald-600"
                      />
                      <span className="w-5 text-sm font-semibold text-zinc-600">
                        {OPTION_LETTERS[k]}
                      </span>
                      <input
                        aria-label={`Question ${i + 1} option ${OPTION_LETTERS[k]}`}
                        className="w-full rounded-md border border-zinc-300 px-2 py-1.5 text-[16px] sm:text-sm"
                        value={o}
                        onChange={(e) =>
                          setQ(i, {
                            options: q.options.map((x, j) => (j === k ? e.target.value : x)),
                          })
                        }
                      />
                    </div>
                  ))}
                </div>
                <p className="mt-1 text-xs text-zinc-500">
                  Select the circle next to the correct answer.
                </p>
              </div>
            ))}
          </Group>
        </>
      )}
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
