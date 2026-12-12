import { describe, expect, it } from 'vitest';
import { parseDelimited } from '../question-bank/tools/csv';
import { parseResponses, templateCsv } from './responses-file';

const parse = (text: string) => parseResponses(parseDelimited(text));

describe('response spreadsheets', () => {
  it('reads an answers column with a set', () => {
    const got = parse('Name,Roll No,Set,Answers\nAsha,101,a,ABCD\nBilal,0102,,"A,,C,4"\n');
    expect(got.rows).toEqual([
      { rollNumber: '101', setCode: 'A', answers: 'ABCD' },
      { rollNumber: '0102', setCode: null, answers: 'A-CD' },
    ]);
    expect(got.problems).toEqual([]);
  });

  it('reads one column per question, in number order, with blanks and double marks', () => {
    const got = parse(
      'roll,booklet,Q2,Q1,Q3,q4\n7,B,C,A,AB,\n8,E,A,A,A,A\n,A,A,A,A,A\n9,C,A,Z,A,A\n',
    );
    expect(got.rows).toEqual([{ rollNumber: '7', setCode: 'B', answers: 'AC*' }]);
    expect(got.problems).toEqual([
      { line: 3, reason: 'bad_set' },
      { line: 4, reason: 'no_roll' },
      { line: 5, reason: 'bad_answer' },
    ]);
  });

  it('reads machine exports with numeric options and tabs', () => {
    const got = parse('Roll Number\t1\t2\t3\n55\t1\t4\tBLANK\n');
    expect(got.rows).toEqual([{ rollNumber: '55', setCode: null, answers: 'AD' }]);
  });

  it('refuses a file without a roll number or answer columns', () => {
    expect(() => parse('Name,Answers\nA,ABCD')).toThrow('no_roll_column');
    expect(() => parse('Roll,Name\n1,A')).toThrow('no_answer_columns');
  });

  it('makes a template', () => {
    expect(templateCsv(3, true)).toBe('Roll No,Set,Q1,Q2,Q3\n');
  });
});
