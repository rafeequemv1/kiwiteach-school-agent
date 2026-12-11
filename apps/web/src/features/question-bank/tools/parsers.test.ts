import { describe, expect, it } from 'vitest';
import { answerIndex, checkDrafts, draftsFromTable, importChunks, templateCsv } from './check';
import { parseDelimited } from './csv';
import { documentText, htmlText } from './docx';
import { parseQuestionText } from './parse-text';
import { sharedStrings, sheetRows } from './xlsx';
import { readZipText } from './zip';

/** A zip with stored (uncompressed) entries, enough for the reader. */
function storedZip(files: Record<string, string>): ArrayBuffer {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const n = enc.encode(name);
    const data = enc.encode(text);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint32(18, data.length, true);
    local.setUint32(22, data.length, true);
    local.setUint16(26, n.length, true);
    parts.push(new Uint8Array(local.buffer), n, data);
    const dir = new DataView(new ArrayBuffer(46));
    dir.setUint32(0, 0x02014b50, true);
    dir.setUint32(20, data.length, true);
    dir.setUint32(24, data.length, true);
    dir.setUint16(28, n.length, true);
    dir.setUint32(42, offset, true);
    central.push(new Uint8Array(dir.buffer), n);
    offset += 30 + n.length + data.length;
  }
  const size = central.reduce((s, p) => s + p.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(10, Object.keys(files).length, true);
  end.setUint32(12, size, true);
  end.setUint32(16, offset, true);
  const all = [...parts, ...central, new Uint8Array(end.buffer)];
  const out = new Uint8Array(all.reduce((s, p) => s + p.length, 0));
  let at = 0;
  for (const p of all) {
    out.set(p, at);
    at += p.length;
  }
  return out.buffer;
}

describe('CSV', () => {
  it('reads quoted cells with commas, quotes and line breaks, and tab-separated pastes', () => {
    expect(parseDelimited('a,"b, c","say ""hi""\nthere"\r\n1,2,3\n')).toEqual([
      ['a', 'b, c', 'say "hi"\nthere'],
      ['1', '2', '3'],
    ]);
    expect(parseDelimited('question\tcorrect\nWhy?\tB')).toEqual([
      ['question', 'correct'],
      ['Why?', 'B'],
    ]);
  });

  it('round-trips the template into a draft', () => {
    const [draft] = draftsFromTable(parseDelimited(templateCsv()));
    expect(draft).toMatchObject({
      questionText: 'What is the SI unit of force? Use $F = ma$.',
      options: ['Joule', 'Newton', 'Watt', 'Pascal'],
      answer: 'B',
      source: 'NEET 2019',
      line: '2',
    });
  });
});

describe('XLSX and DOCX', () => {
  it('reads shared strings, inline strings and numbers into columns by reference', () => {
    const strings = sharedStrings(
      '<sst><si><t>question</t></si><si><r><t>Why </t></r><r><t>&amp; how?</t></r></si></sst>',
    );
    const rows = sheetRows(
      '<sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="inlineStr"><is><t>correct</t></is></c></row>' +
        '<row r="2"><c r="A2" t="s"><v>1</v></c><c r="C2"><v>2</v></c></row><row r="3"/></sheetData>',
      strings,
    );
    expect(rows).toEqual([
      ['question', '', 'correct'],
      ['Why & how?', '', '2'],
    ]);
  });

  it('reads a zip and a Word document’s paragraphs, equations included', async () => {
    const xml =
      '<w:document><w:body><w:p><w:r><w:t>1. Speed is</w:t></w:r><m:oMath><m:r><m:t>d/t</m:t></m:r></m:oMath></w:p>' +
      '<w:p><w:r><w:t xml:space="preserve">(A) one </w:t><w:tab/><w:t>(B) two</w:t></w:r></w:p></w:body></w:document>';
    const files = await readZipText(storedZip({ 'word/document.xml': xml, 'x.bin': 'skip' }), (n) =>
      n.startsWith('word/'),
    );
    expect(Object.keys(files)).toEqual(['word/document.xml']);
    expect(documentText(files['word/document.xml'] ?? '')).toBe(
      '1. Speed isd/t\n(A) one \t(B) two',
    );
    expect(htmlText('<body><p>1. A &amp; B</p><p>(A) x</p></body>')).toBe('1. A & B\n(A) x\n');
  });
});

describe('paper text', () => {
  it('splits numbered questions with inline or line options, answers and solutions', () => {
    const drafts = parseQuestionText(
      [
        'Q1. What is $2+2$? (A) 3 (B) 4 (C) 5 (D) 6',
        'Ans: B',
        'Solution: Add them.',
        '2. Pick the noble gas',
        '1) Neon',
        '2) Sodium',
        '3) Iron',
        '4) Carbon',
        'Answer: (1)',
        '3. No answer here (a) x (b) y (c) z (d) w',
      ].join('\n'),
    );
    expect(drafts.map((d) => [d.line, d.questionText, d.options, d.answer])).toEqual([
      ['Q1', 'What is $2+2$?', ['3', '4', '5', '6'], 'B'],
      ['Q2', 'Pick the noble gas', ['Neon', 'Sodium', 'Iron', 'Carbon'], '1'],
      ['Q3', 'No answer here', ['x', 'y', 'z', 'w'], ''],
    ]);
    expect(drafts[0]?.explanation).toBe('Add them.');
  });
});

describe('preview checks', () => {
  const chapters = [{ id: 'ch1', name: 'Optics' }];
  const base = {
    line: '2',
    questionText: 'What is a lens?',
    options: ['a', 'b', 'c', 'd'],
    answer: 'b',
    explanation: '',
    difficulty: '',
    type: '',
    topic: '',
    chapter: 'optics',
    source: '',
    figureUrl: '',
  };

  it('reads answers as letters, numbers or option text', () => {
    expect(answerIndex('(c)', ['x', 'y', 'z'])).toBe(2);
    expect(answerIndex('2', ['x', 'y'])).toBe(1);
    expect(answerIndex(' Y ', ['x', 'y'])).toBe(1);
    expect(answerIndex('maybe', ['x', 'y'])).toBeNull();
  });

  it('flags missing answers, duplicates in the file and the bank, and unknown chapters', () => {
    const checked = checkDrafts(
      [
        base,
        { ...base, line: '3', questionText: 'WHAT is a lens' },
        { ...base, line: '4', questionText: 'Known stem', answer: '' },
        { ...base, line: '5', questionText: 'Elsewhere', chapter: 'Thermo' },
        { ...base, line: '6', questionText: 'Odd', difficulty: 'Brutal', answer: 'F' },
        { ...base, line: '7', questionText: 'No chapter given', chapter: '' },
      ],
      chapters,
      null,
      new Set([
        checkDrafts([{ ...base, questionText: 'Known stem' }], chapters, null, new Set())[0]
          ?.hash ?? '',
      ]),
    );
    expect(checked.map((c) => c.problems)).toEqual([
      [],
      ['duplicate_file'],
      ['no_answer', 'duplicate_bank'],
      ['unknown_chapter'],
      ['bad_answer', 'bad_difficulty'],
      ['unknown_chapter'],
    ]);
    expect(checked[0]?.row).toMatchObject({ chapterId: 'ch1', correctIndex: 1, type: 'mcq' });
    const fallback = checkDrafts([{ ...base, chapter: '' }], chapters, 'ch1', new Set());
    expect(fallback[0]?.row?.chapterId).toBe('ch1');
  });

  it('chunks rows by count and by size', () => {
    expect(importChunks(Array.from({ length: 120 }, (_, i) => i)).map((c) => c.length)).toEqual([
      50, 50, 20,
    ]);
    const big = 'x'.repeat(20_000);
    expect(importChunks([big, big, big, big]).map((c) => c.length)).toEqual([2, 2]);
  });
});
