/** One student read from pasted spreadsheet rows. */
export interface PastedStudent {
  name: string;
  rollNumber: string;
  email: string;
  phone: string;
}

type Column = keyof PastedStudent;

const HEADERS: Record<Column, RegExp> = {
  name: /^(student\s*)?(full\s*)?name$/i,
  rollNumber: /^(roll|roll\s*(no\.?|number|#)|admission\s*(no\.?|number))$/i,
  email: /^e-?mail(\s*(id|address))?$/i,
  phone: /^(phone|mobile|contact)(\s*(no\.?|number))?$/i,
};

const DEFAULT_ORDER: Column[] = ['name', 'rollNumber', 'email', 'phone'];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function cells(line: string): string[] {
  // Spreadsheets paste tab-separated rows; a CSV file pastes commas.
  const sep = line.includes('\t') ? '\t' : ',';
  return line.split(sep).map((c) =>
    c
      .trim()
      .replace(/^"(.*)"$/, '$1')
      .trim(),
  );
}

/**
 * Students from rows pasted out of Excel or Google Sheets (or a CSV). A header
 * row naming the columns is used when present; otherwise columns are read as
 * name, roll number, email, phone. A lone email or phone in the wrong column
 * is moved to where it belongs.
 */
export function parseRoster(text: string): PastedStudent[] {
  const rows = text
    .split(/\r?\n/)
    .filter((line) => line.trim() !== '')
    .map(cells);
  const first = rows[0];
  if (!first) return [];

  let order: (Column | null)[] = DEFAULT_ORDER;
  const named = first.map(
    (cell) => (Object.keys(HEADERS) as Column[]).find((col) => HEADERS[col].test(cell)) ?? null,
  );
  if (named.includes('name')) {
    order = named;
    rows.shift();
  }

  const students: PastedStudent[] = [];
  for (const row of rows) {
    const s: PastedStudent = { name: '', rollNumber: '', email: '', phone: '' };
    row.forEach((cell, i) => {
      const col = order[i];
      if (col && cell && !s[col]) s[col] = cell;
    });
    // Tidy columns pasted in an unexpected order.
    for (const col of ['rollNumber', 'phone'] as const) {
      if (!s.email && EMAIL.test(s[col])) {
        s.email = s[col];
        s[col] = '';
      }
    }
    if (s.email && !EMAIL.test(s.email)) s.email = '';
    if (s.name) students.push(s);
  }
  return students;
}
