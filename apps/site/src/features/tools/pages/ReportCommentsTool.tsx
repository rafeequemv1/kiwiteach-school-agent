import { useMemo, useState } from 'react';
import type { ToolInfo } from '../catalog';
import { newSeed } from '../generators/random';
import {
  buildReportComments,
  type CommentStudent,
  defaultReportCommentsInput,
  IMPROVEMENTS,
  LEVEL_LABEL,
  parseStudentList,
  type ReportCommentsInput,
  STRENGTHS,
} from '../generators/reportComments';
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

const label = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const listText = (students: CommentStudent[]) =>
  students.map((s) => `${s.name}, ${s.pronoun}, ${LEVEL_LABEL[s.level].toLowerCase()}`).join('\n');

export default function ReportCommentsTool({ tool }: { tool: ToolInfo }) {
  const [input, setInput, reset] = useSavedState<ReportCommentsInput>(
    'report-comments',
    defaultReportCommentsInput,
  );
  const [classList, setClassList] = useState(() => listText(input.students));
  const [copied, setCopied] = useState<string>('');
  const set = (patch: Partial<ReportCommentsInput>) => setInput((p) => ({ ...p, ...patch }));
  const toggle = (key: 'strengths' | 'improvements', id: string) =>
    set({
      [key]: input[key].includes(id) ? input[key].filter((k) => k !== id) : [...input[key], id],
    } as Partial<ReportCommentsInput>);
  const { doc, comments } = useMemo(() => buildReportComments(input), [input]);

  const copyOne = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      window.setTimeout(() => setCopied(''), 1500);
    } catch {
      setCopied('');
    }
  };

  const form = (
    <>
      <Group
        title="Comment settings"
        action={
          <SmallButton
            onClick={() => {
              reset();
              setClassList(listText(defaultReportCommentsInput().students));
            }}
          >
            Reset sample
          </SmallButton>
        }
      >
        <div className={grid2}>
          <TextInput
            id="rc-subject"
            label="Subject"
            value={input.subject}
            onChange={(v) => set({ subject: v })}
          />
          <Select
            id="rc-tone"
            label="Tone"
            value={input.tone}
            options={[
              ['warm', 'Warm'],
              ['formal', 'Formal'],
            ]}
            onChange={(v) => set({ tone: v })}
          />
        </div>
        <NumberInput
          id="rc-variants"
          label="Versions per student"
          value={input.variants}
          min={1}
          max={5}
          onChange={(v) => set({ variants: v })}
        />
        <div>
          <SmallButton onClick={() => set({ seed: newSeed() })}>Rewrite all comments</SmallButton>
        </div>
      </Group>
      <Group title="Strengths to mention">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {Object.keys(STRENGTHS).map((k) => (
            <Check
              key={k}
              id={`st-${k}`}
              label={label(STRENGTHS[k])}
              checked={input.strengths.includes(k)}
              onChange={() => toggle('strengths', k)}
            />
          ))}
        </div>
      </Group>
      <Group title="Next steps to suggest">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {Object.keys(IMPROVEMENTS).map((k) => (
            <Check
              key={k}
              id={`im-${k}`}
              label={label(IMPROVEMENTS[k])}
              checked={input.improvements.includes(k)}
              onChange={() => toggle('improvements', k)}
            />
          ))}
        </div>
      </Group>
      <Group title="Class list">
        <TextArea
          id="rc-list"
          label="One student per line: name, pronoun, level"
          rows={6}
          value={classList}
          onChange={(v) => {
            setClassList(v);
            set({ students: parseStudentList(v, { pronoun: 'they', level: 'good' }) });
          }}
          hint="Pronoun: he, she or they. Level: excellent, good, satisfactory or needs support (A/B/C/D also work)."
        />
      </Group>
    </>
  );

  const output = (
    <>
      <ExportBar doc={doc} csv />
      <div className="mb-4 grid gap-3" data-testid="comment-cards">
        {comments.map((c, i) => (
          <div key={i} className="rounded-xl border border-zinc-200 bg-white p-4">
            <p className="mb-2 text-sm font-semibold text-zinc-900">
              {c.student.name}{' '}
              <span className="font-normal text-zinc-500">· {LEVEL_LABEL[c.student.level]}</span>
            </p>
            {c.options.map((o, k) => (
              <div
                key={k}
                className="mb-2 flex items-start gap-2 rounded-lg bg-zinc-50 p-2 text-sm text-zinc-800"
              >
                <p className="flex-1">{o}</p>
                <SmallButton onClick={() => copyOne(o, `${i}-${k}`)}>
                  {copied === `${i}-${k}` ? 'Copied' : 'Copy'}
                </SmallButton>
              </div>
            ))}
          </div>
        ))}
      </div>
      <DocPreview doc={doc} />
    </>
  );
  return <ToolShell tool={tool} form={form} output={output} />;
}
