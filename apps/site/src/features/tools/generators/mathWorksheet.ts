import { safeFilename, type ToolBlock, type ToolDoc } from '../doc/toolDoc';
import { pick, randInt, seededRandom } from './random';

export type MathOp = 'add' | 'sub' | 'mul' | 'div';

export const OP_SYMBOL: Record<MathOp, string> = { add: '+', sub: '−', mul: '×', div: '÷' };
export const OP_LABEL: Record<MathOp, string> = {
  add: 'Addition',
  sub: 'Subtraction',
  mul: 'Multiplication',
  div: 'Division',
};

export type MathWorksheetInput = {
  title: string;
  ops: MathOp[];
  min: number;
  max: number;
  count: number;
  columns: number;
  allowNegative: boolean;
  includeAnswerKey: boolean;
  seed: number;
};

export type MathProblem = { a: number; b: number; op: MathOp; answer: number; text: string };

export function defaultMathWorksheetInput(): MathWorksheetInput {
  return {
    title: 'Practice Worksheet',
    ops: ['add', 'sub'],
    min: 10,
    max: 99,
    count: 30,
    columns: 3,
    allowNegative: false,
    includeAnswerKey: true,
    seed: 2027,
  };
}

export function makeProblems(input: MathWorksheetInput): MathProblem[] {
  const rnd = seededRandom(input.seed);
  const ops = input.ops.length ? input.ops : (['add'] as MathOp[]);
  const lo = Math.min(input.min, input.max);
  const hi = Math.max(input.min, input.max);
  const count = Math.max(1, Math.min(200, Math.floor(input.count)));
  const out: MathProblem[] = [];
  for (let i = 0; i < count; i += 1) {
    const op = pick(ops, rnd);
    let a = randInt(rnd, lo, hi);
    let b = randInt(rnd, lo, hi);
    let answer: number;
    if (op === 'add') answer = a + b;
    else if (op === 'sub') {
      if (!input.allowNegative && b > a) [a, b] = [b, a];
      answer = a - b;
    } else if (op === 'mul') answer = a * b;
    else {
      // Exact division: build the dividend from divisor x quotient, never divide by zero.
      b = Math.max(1, b === 0 ? 1 : Math.abs(b));
      const quotient = randInt(rnd, Math.max(0, lo), Math.max(1, Math.min(hi, 12)));
      a = b * quotient;
      answer = quotient;
    }
    out.push({ a, b, op, answer, text: `${a} ${OP_SYMBOL[op]} ${b} =` });
  }
  return out;
}

export function buildMathWorksheet(input: MathWorksheetInput): ToolDoc {
  const problems = makeProblems(input);
  const cols = Math.max(1, Math.min(4, Math.floor(input.columns)));
  const grid = (cell: (p: MathProblem, i: number) => string): string[][] => {
    const rows: string[][] = [];
    for (let i = 0; i < problems.length; i += cols) {
      rows.push(
        Array.from({ length: cols }, (_, k) =>
          problems[i + k] ? cell(problems[i + k], i + k) : '',
        ),
      );
    }
    return rows;
  };
  const head: string[] = [];
  const blocks: ToolBlock[] = [
    { t: 'title', text: input.title.trim() || 'Math Worksheet' },
    {
      t: 'subtitle',
      text: `${input.ops.map((o) => OP_LABEL[o]).join(', ')}  |  Numbers ${Math.min(input.min, input.max)}-${Math.max(input.min, input.max)}  |  ${problems.length} problems`,
    },
    {
      t: 'fields',
      items: [
        ['Name', ''],
        ['Date', ''],
        ['Score', `____ / ${problems.length}`],
      ],
    },
    { t: 'table', head, rows: grid((p, i) => `${i + 1})  ${p.text} ______`) },
  ];
  if (input.includeAnswerKey) {
    blocks.push(
      { t: 'break' },
      { t: 'title', text: 'Answer Key' },
      { t: 'table', head, rows: grid((p, i) => `${i + 1})  ${p.text} ${p.answer}`) },
    );
  }
  return { filename: safeFilename(input.title, 'math-worksheet'), blocks };
}
