import { jsPDF } from 'jspdf';
import { useMemo } from 'react';
import type { ToolInfo } from '../catalog';
import { pdfSafe } from '../doc/exportFiles';
import { safeFilename, type ToolDoc } from '../doc/toolDoc';
import { ExportBar } from '../ui/ExportBar';
import { Group, grid2, Select, SmallButton, TextArea, TextInput } from '../ui/fields';
import { ToolShell } from '../ui/ToolShell';
import { useSavedState } from '../ui/useSavedState';

export type CertificateInput = {
  school: string;
  heading: string;
  names: string;
  reason: string;
  date: string;
  sign1: string;
  sign2: string;
  colour: 'indigo' | 'green' | 'maroon' | 'gold';
};

const COLOURS: Record<CertificateInput['colour'], [number, number, number]> = {
  indigo: [55, 48, 163],
  green: [21, 128, 61],
  maroon: [127, 29, 29],
  gold: [161, 98, 7],
};

export const defaultCertificateInput = (): CertificateInput => ({
  school: 'Your School Name',
  heading: 'Certificate of Achievement',
  names: 'Ananya Iyer\nRohan Das',
  reason: 'for outstanding effort in the Science Exhibition',
  date: '',
  sign1: 'Class Teacher',
  sign2: 'Principal',
  colour: 'indigo',
});

export const certificateNames = (raw: string) => {
  const list = raw
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  return list.length ? list : [''];
};

/** One landscape A4 page per name. */
export function buildCertificatePdf(input: CertificateInput): jsPDF {
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const [r, g, b] = COLOURS[input.colour] ?? COLOURS.indigo;
  const W = 297;
  const H = 210;
  certificateNames(input.names).forEach((name, i) => {
    if (i > 0) pdf.addPage();
    pdf.setDrawColor(r, g, b);
    pdf.setLineWidth(2.2);
    pdf.rect(10, 10, W - 20, H - 20);
    pdf.setLineWidth(0.6);
    pdf.rect(15, 15, W - 30, H - 30);
    pdf.setTextColor(60);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(16);
    if (input.school.trim()) pdf.text(pdfSafe(input.school.trim()), W / 2, 38, { align: 'center' });
    pdf.setTextColor(r, g, b);
    pdf.setFont('times', 'bold');
    pdf.setFontSize(34);
    pdf.text(pdfSafe(input.heading.trim() || 'Certificate'), W / 2, 62, { align: 'center' });
    pdf.setTextColor(70);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(14);
    pdf.text('This certificate is presented to', W / 2, 82, { align: 'center' });
    pdf.setTextColor(20);
    pdf.setFont('times', 'bolditalic');
    pdf.setFontSize(36);
    if (name) pdf.text(pdfSafe(name), W / 2, 104, { align: 'center' });
    else {
      pdf.setDrawColor(150);
      pdf.setLineWidth(0.3);
      pdf.line(W / 2 - 70, 104, W / 2 + 70, 104);
    }
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(14);
    pdf.setTextColor(60);
    const reason = pdf.splitTextToSize(pdfSafe(input.reason.trim()), W - 80) as string[];
    reason.slice(0, 3).forEach((ln, k) => {
      pdf.text(ln, W / 2, 122 + k * 7, { align: 'center' });
    });
    const sigY = 168;
    pdf.setDrawColor(90);
    pdf.setLineWidth(0.3);
    const slots = [
      input.date.trim() ? `Date: ${input.date.trim()}` : 'Date',
      input.sign1.trim(),
      input.sign2.trim(),
    ].filter(Boolean);
    slots.forEach((label, k) => {
      const cx = (W / (slots.length + 1)) * (k + 1);
      pdf.line(cx - 32, sigY, cx + 32, sigY);
      pdf.setFontSize(11);
      pdf.text(pdfSafe(label), cx, sigY + 6, { align: 'center' });
    });
    pdf.setFontSize(7);
    pdf.setTextColor(170);
    pdf.text('Made free with KiwiTeach - kiwiteach.com/tools', W / 2, H - 12, { align: 'center' });
  });
  return pdf;
}

function Preview({ input }: { input: CertificateInput }) {
  const names = certificateNames(input.names);
  const colour = `rgb(${(COLOURS[input.colour] ?? COLOURS.indigo).join(',')})`;
  return (
    <div
      className="rounded-xl border border-zinc-200 bg-white p-3 shadow-xs"
      data-testid="certificate-preview"
    >
      <div
        className="mx-auto aspect-297/210 max-w-2xl border-[6px] p-1.5"
        style={{ borderColor: colour }}
      >
        <div
          className="flex h-full flex-col items-center justify-center border px-6 text-center"
          style={{ borderColor: colour }}
        >
          {input.school.trim() ? (
            <p className="text-sm font-bold text-zinc-600">{input.school}</p>
          ) : null}
          <p className="mt-2 font-serif text-2xl font-bold sm:text-3xl" style={{ color: colour }}>
            {input.heading || 'Certificate'}
          </p>
          <p className="mt-3 text-sm text-zinc-600">This certificate is presented to</p>
          <p className="mt-2 min-h-10 font-serif text-2xl font-bold italic text-zinc-900 sm:text-3xl">
            {names[0] || '__________________'}
          </p>
          <p className="mt-2 max-w-md text-sm text-zinc-600">{input.reason}</p>
          <div className="mt-6 flex w-full justify-around text-xs text-zinc-600">
            {[input.date.trim() ? `Date: ${input.date}` : 'Date', input.sign1, input.sign2]
              .filter(Boolean)
              .map((l) => (
                <span key={l} className="w-24 border-t border-zinc-500 pt-1">
                  {l}
                </span>
              ))}
          </div>
        </div>
      </div>
      <p className="mt-2 text-center text-xs text-zinc-500">
        {names.length > 1
          ? `${names.length} certificates, one page each (preview shows the first).`
          : 'One landscape A4 page.'}
      </p>
    </div>
  );
}

export default function CertificateTool({ tool }: { tool: ToolInfo }) {
  const [input, setInput, reset] = useSavedState<CertificateInput>(
    'certificate',
    defaultCertificateInput,
  );
  const set = (patch: Partial<CertificateInput>) => setInput((p) => ({ ...p, ...patch }));
  const doc: ToolDoc = useMemo(
    () => ({ filename: safeFilename(input.heading, 'certificate'), blocks: [] }),
    [input.heading],
  );
  const form = (
    <Group title="Certificate" action={<SmallButton onClick={reset}>Reset</SmallButton>}>
      <TextInput
        id="ct-school"
        label="School name"
        value={input.school}
        onChange={(v) => set({ school: v })}
      />
      <TextInput
        id="ct-heading"
        label="Heading"
        value={input.heading}
        onChange={(v) => set({ heading: v })}
        hint="For example Certificate of Merit, Participation or Appreciation."
      />
      <TextArea
        id="ct-names"
        label="Names (one per line, one certificate each)"
        rows={6}
        value={input.names}
        onChange={(v) => set({ names: v })}
        hint="Leave empty for a blank line to write on."
      />
      <TextInput
        id="ct-reason"
        label="Reason"
        value={input.reason}
        onChange={(v) => set({ reason: v })}
      />
      <TextInput
        id="ct-date"
        label="Date (optional)"
        value={input.date}
        onChange={(v) => set({ date: v })}
      />
      <div className={grid2}>
        <TextInput
          id="ct-sign1"
          label="Signature 1"
          value={input.sign1}
          onChange={(v) => set({ sign1: v })}
        />
        <TextInput
          id="ct-sign2"
          label="Signature 2"
          value={input.sign2}
          onChange={(v) => set({ sign2: v })}
        />
      </div>
      <Select
        id="ct-colour"
        label="Colour"
        value={input.colour}
        onChange={(v) => set({ colour: v })}
        options={[
          ['indigo', 'Indigo'],
          ['green', 'Green'],
          ['maroon', 'Maroon'],
          ['gold', 'Gold'],
        ]}
      />
    </Group>
  );
  return (
    <ToolShell
      tool={tool}
      form={form}
      output={
        <>
          <ExportBar
            doc={doc}
            hideWord
            onPdf={() => {
              buildCertificatePdf(input).save(`${doc.filename}.pdf`);
            }}
          />
          <Preview input={input} />
        </>
      }
    />
  );
}
