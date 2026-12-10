import { useMemo } from 'react';
import type { ToolInfo } from '../catalog';
import { safeFilename, type ToolDoc } from '../doc/toolDoc';
import { ExportBar } from '../ui/ExportBar';
import { Group, NumberInput, SmallButton, TextInput } from '../ui/fields';
import { ToolShell } from '../ui/ToolShell';
import { useSavedState } from '../ui/useSavedState';

type OmrInput = { school: string; examTitle: string; questions: number; note: string };
const defaults = (): OmrInput => ({
  school: 'Your School Name',
  examTitle: 'NEET Mock Test 1',
  questions: 180,
  note: '',
});

/** Uses the same NEET-style OMR layout as the KiwiTeach app, so KiwiScan can read the printed sheets. */
async function downloadOmr(input: OmrInput) {
  const { generateOMR } = await import('../../quiz/components/OMR/OMRGenerator');
  const n = Math.max(1, Math.min(180, Math.floor(input.questions)));
  await generateOMR({
    topic: input.examTitle.trim() || 'OMR Answer Sheet',
    // Only the count matters for a blank sheet: bubbles after the last question are greyed out.
    questions: n >= 180 ? [] : (Array.from({ length: n }, () => ({})) as never[]),
    filename: `${safeFilename(input.examTitle || 'omr-sheet', 'omr-sheet')}-OMR.pdf`,
    brandConfig: input.school.trim()
      ? {
          name: input.school.trim(),
          logo: null,
          showOnTest: false,
          showOnOmr: true,
          showLogoWatermark: false,
          footerText: '',
        }
      : undefined,
    bottomNote: input.note.trim() || undefined,
  });
}

function OmrPreview({ input }: { input: OmrInput }) {
  const n = Math.max(1, Math.min(180, Math.floor(input.questions) || 1));
  const rows = 15;
  return (
    <div
      className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs"
      data-testid="omr-preview"
    >
      <div className="mb-3 border-b-2 border-pink-600 pb-2">
        <p className="text-lg font-bold uppercase text-pink-600">
          {input.school.trim() || 'OMR Answer Sheet'}
        </p>
        <p className="text-sm text-zinc-600">
          {input.examTitle || 'Exam'} · {n} questions · A4, print at 100%
        </p>
      </div>
      <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-xs sm:grid-cols-3">
        {Array.from({ length: rows * 3 }, (_, i) => {
          const q = i + 1;
          const used = q <= n;
          return (
            <div key={q} className={`flex items-center gap-1.5 ${used ? '' : 'opacity-30'}`}>
              <span className="w-6 text-right font-semibold text-zinc-700">{q}</span>
              {['A', 'B', 'C', 'D'].map((l) => (
                <span
                  key={l}
                  className="flex h-4 w-4 items-center justify-center rounded-full border border-pink-500 text-[8px] text-pink-600"
                >
                  {l}
                </span>
              ))}
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-zinc-500">
        Preview of the first 45 rows. The PDF has the full 180-question NEET-style layout with
        candidate details; questions after {n} are greyed out.
      </p>
    </div>
  );
}

export default function OmrSheetTool({ tool }: { tool: ToolInfo }) {
  const [input, setInput, reset] = useSavedState<OmrInput>('omr-sheet', defaults);
  const set = (patch: Partial<OmrInput>) => setInput((p) => ({ ...p, ...patch }));
  const doc: ToolDoc = useMemo(
    () => ({ filename: safeFilename(input.examTitle, 'omr-sheet'), blocks: [] }),
    [input.examTitle],
  );
  const form = (
    <Group title="OMR sheet" action={<SmallButton onClick={reset}>Reset</SmallButton>}>
      <TextInput
        id="omr-school"
        label="School / coaching name"
        value={input.school}
        onChange={(v) => set({ school: v })}
        hint="Printed in the header. Leave empty for the KiwiTeach header."
      />
      <TextInput
        id="omr-title"
        label="Exam title"
        value={input.examTitle}
        onChange={(v) => set({ examTitle: v })}
      />
      <NumberInput
        id="omr-count"
        label="Number of questions (1-180)"
        value={input.questions}
        min={1}
        max={180}
        onChange={(v) => set({ questions: v })}
      />
      <TextInput
        id="omr-note"
        label="Note at the bottom (optional)"
        value={input.note}
        onChange={(v) => set({ note: v })}
      />
    </Group>
  );
  return (
    <ToolShell
      tool={tool}
      form={form}
      output={
        <>
          <ExportBar doc={doc} hideWord onPdf={() => downloadOmr(input)} />
          <OmrPreview input={input} />
        </>
      }
    />
  );
}
