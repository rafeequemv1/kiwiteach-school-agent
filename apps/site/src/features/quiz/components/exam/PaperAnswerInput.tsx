import { numberKeyText, type PaperAnswer, rowIsRight } from '@kiwiteach/questions/scoring';
import { Delete } from 'lucide-react';
import type { Question } from '../../types';

const PAD = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '-', '0', '.'];

/** Adds one key to a typed number, keeping it a number (one sign, one point, 12 characters). */
export function typeKey(value: string, key: string): string {
  if (key === 'Backspace') return value.slice(0, -1);
  if (key === '-') return value.startsWith('-') ? value.slice(1) : `-${value}`;
  if (value.length >= 12 || !/^[\d.]$/.test(key) || (key === '.' && value.includes('.'))) {
    return value;
  }
  return value + key;
}

function NumberInput({
  question,
  value,
  review,
  right,
  onChange,
}: {
  question: Question;
  value: string;
  review: boolean;
  right: boolean;
  onChange: (value: string) => void;
}) {
  const tone = !review
    ? 'border-zinc-300 focus:border-zinc-900'
    : right
      ? 'border-emerald-500 bg-emerald-50'
      : value
        ? 'border-rose-400 bg-rose-50'
        : 'border-zinc-200';
  return (
    <div className="flex flex-wrap items-start gap-4">
      <label className="block">
        <span className="mb-1.5 block text-xs font-medium text-zinc-500">Your answer</span>
        <input
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={value}
          readOnly={review}
          placeholder="Type a number"
          onChange={(e) => {
            const v = e.target.value.replace('−', '-').replace(',', '.');
            if (/^-?\d*\.?\d*$/.test(v) && v.length <= 12) onChange(v);
          }}
          className={`h-12 w-52 rounded-xl border bg-white px-4 text-lg font-semibold tabular-nums text-zinc-900 outline-none ${tone}`}
        />
      </label>
      {review ? (
        <div>
          <p className="mb-1.5 text-xs font-medium text-zinc-500">Correct answer</p>
          <p className="flex h-12 items-center rounded-xl border border-emerald-500 bg-emerald-50 px-4 text-lg font-semibold tabular-nums text-emerald-800">
            {numberKeyText(question.scoring?.ranges) || '–'}
          </p>
        </div>
      ) : (
        <div className="grid w-52 grid-cols-3 gap-1.5">
          {PAD.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => onChange(typeKey(value, k))}
              aria-label={k === '-' ? 'Minus sign' : k === '.' ? 'Decimal point' : k}
              className="h-9 rounded-lg border border-zinc-200 bg-white text-base font-medium text-zinc-800 hover:border-zinc-400"
            >
              {k === '-' ? '−' : k}
            </button>
          ))}
          <button
            type="button"
            onClick={() => onChange(typeKey(value, 'Backspace'))}
            className="col-span-3 flex h-9 items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white text-sm font-medium text-zinc-600 hover:border-zinc-400"
          >
            <Delete size={15} aria-hidden /> Delete
          </button>
        </div>
      )}
    </div>
  );
}

function GridInput({
  question,
  rows,
  review,
  onToggle,
}: {
  question: Question;
  rows: number[][];
  review: boolean;
  onToggle: (row: number, column: number) => void;
}) {
  const columns = question.scoring?.columns ?? [];
  const keys = question.scoring?.rows ?? [];
  const names = question.scoring?.rowNames ?? ['A', 'B', 'C', 'D'];
  return (
    <div className="overflow-x-auto">
      <table className="border-separate border-spacing-x-2 border-spacing-y-1.5">
        <caption className="mb-1 text-left text-xs font-medium text-zinc-500">
          {review ? 'Correct answer in green' : 'Choose one or more for each row'}
        </caption>
        <tbody>
          {names.map((name, r) => {
            const mine = rows[r] ?? [];
            // When the paper accepts more than one answer, show the student's own if it is one.
            const key = (rowIsRight(keys[r], mine) ? mine : keys[r]?.[0]) ?? [];
            return (
              <tr key={name}>
                <th scope="row" className="pr-2 text-sm font-semibold text-zinc-800">
                  {name}
                </th>
                {columns.map((c, i) => {
                  const on = mine.includes(i);
                  const right = key.includes(i);
                  const tone = !review
                    ? on
                      ? 'border-zinc-900 bg-zinc-900 text-white'
                      : 'border-zinc-300 bg-white text-zinc-600 hover:border-zinc-500'
                    : right
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : on
                        ? 'border-rose-500 bg-rose-500 text-white'
                        : 'border-zinc-200 bg-white text-zinc-400';
                  return (
                    <td key={c}>
                      <button
                        type="button"
                        aria-pressed={on}
                        aria-label={`${name} matches ${c}`}
                        disabled={review}
                        onClick={() => onToggle(r, i)}
                        className={`size-10 rounded-full border text-sm font-semibold ${tone} ${
                          review && on ? 'ring-2 ring-zinc-900 ring-offset-1' : ''
                        }`}
                      >
                        {c}
                      </button>
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
      {review ? <p className="mt-1 text-xs text-zinc-500">Your choices have a dark ring.</p> : null}
    </div>
  );
}

/** The answer area of a question answered with a number or a matching grid. */
export function PaperAnswerInput({
  question,
  answer,
  review,
  right,
  onChange,
}: {
  question: Question;
  answer: PaperAnswer | undefined;
  review: boolean;
  right: boolean;
  onChange: (answer: PaperAnswer) => void;
}) {
  if (question.scoring?.kind === 'number') {
    const value = answer && 'value' in answer ? answer.value : '';
    return (
      <NumberInput
        question={question}
        value={value}
        review={review}
        right={right}
        onChange={(v) => onChange({ value: v })}
      />
    );
  }
  const rows = answer && 'rows' in answer ? answer.rows : [];
  return (
    <GridInput
      question={question}
      rows={rows}
      review={review}
      onToggle={(r, c) => {
        const count = question.scoring?.rowNames?.length ?? 4;
        const next = Array.from({ length: count }, (_, i) => [...(rows[i] ?? [])]);
        const row = next[r] ?? [];
        next[r] = row.includes(c) ? row.filter((x) => x !== c) : [...row, c].sort((a, b) => a - b);
        onChange({ rows: next });
      }}
    />
  );
}
