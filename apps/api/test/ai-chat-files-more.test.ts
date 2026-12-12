import { exports } from 'cloudflare:workers';
import type { AiAttachment } from '@kiwiteach/shared';
import { describe, expect, it } from 'vitest';
import { extractAttachment, sniffAttachment } from '../src/ai/attachments';
import { csvToMarkdown, docTextRuns, parseCsv } from '../src/ai/csv';
import { wantsTools } from '../src/ai/intent';
import { classNamesFor, findClass, findSubject, parseQuery } from '../src/ai/tools/bank-match';
import { callKey, failureResult } from '../src/ai/tools/failure';
import { newOrder } from '../src/ai/tools/test-manage';
import type { Bindings } from '../src/env';
import { row } from './ai-agent-actions-support';
import { seed, sessionCookie, sessionFor, TEST_ORIGIN } from './support';

/** CSV and .doc files in the chat, and the pure parts of the chat fixes. */

describe('class and subject names', () => {
  it('finds a class however it is written', () => {
    for (const text of [
      'Class 11',
      'XI',
      '11th',
      '+1',
      'plus one',
      'Plus 1',
      '1st PUC',
      'std 11',
    ]) {
      expect(findClass(text)?.n, text).toBe(11);
    }
    for (const text of ['Class 12', 'XII', '12', '+ 2', 'Plus Two', 'second year PU']) {
      expect(findClass(text)?.n, text).toBe(12);
    }
    expect(findClass('class 9')?.n).toBe(9);
    expect(findClass('x-rays and 10 questions')).toBeNull();
    expect(classNamesFor(11)).toContain('plus 1');
    expect(classNamesFor(12)).toContain('plus 2');
  });

  it('maps Biology to Botany and Zoology, and splits a query', () => {
    expect(findSubject('biology')?.names).toEqual(['botany', 'zoology', 'biology']);
    expect(parseQuery('Class 11 Physics laws of motion')).toMatchObject({
      klass: { n: 11 },
      subject: { names: ['physics'] },
      words: ['laws', 'motion'],
    });
    expect(parseQuery('make a question paper').words).toEqual([]);
  });
});

describe('routing', () => {
  it('sends a vague paper request, folders and "remember" to the agent', () => {
    for (const q of [
      'make a question paper',
      'Remember that I teach Plus 2 Physics',
      'move the optics test into a folder',
      'show OMR results of the unit test',
    ]) {
      expect(wantsTools(q), q).toBe(true);
    }
    expect(wantsTools('Explain osmosis')).toBe(false);
  });
});

describe('failures', () => {
  it('tells the model where to get real ids', () => {
    expect(failureResult('chapter_not_found', 'x').next).toContain('list_chapters');
    expect(failureResult('weird', 'x')).toEqual({ error: 'weird', message: 'x' });
  });

  it('keys a call by its name and arguments, whatever the key order', () => {
    expect(callKey('a', { x: 1, y: [{ b: 2, a: 1 }] })).toBe(
      callKey('a', { y: [{ a: 1, b: 2 }], x: 1 }),
    );
    expect(callKey('a', { x: 1 })).not.toBe(callKey('a', { x: 2 }));
  });

  it('works out a new question order', () => {
    expect(newOrder(4, [1, 3])).toEqual([3, 2, 1, 4]);
    expect(newOrder(4, undefined, [4, 2])).toEqual([4, 2, 1, 3]);
  });
});

describe('CSV and .doc files', () => {
  it('reads quoted cells, other delimiters and line breaks into a table', () => {
    expect(parseCsv('a,b\n"x, y","say ""hi"""\r\n1,2')).toEqual([
      ['a', 'b'],
      ['x, y', 'say "hi"'],
      ['1', '2'],
    ]);
    expect(parseCsv('name;marks\nRavi;30')).toEqual([
      ['name', 'marks'],
      ['Ravi', '30'],
    ]);
    const table = csvToMarkdown('﻿Name,Marks\nRavi,30\nPriya|x,28\n');
    expect(table).toContain('2 rows');
    expect(table).toContain('| Name | Marks |');
    expect(table).toContain('| Priya\\|x | 28 |');
  });

  it('pulls text out of an old Word file', async () => {
    const words = 'Question 1. What is the SI unit of force?';
    const utf16 = new Uint8Array(words.length * 2);
    for (let i = 0; i < words.length; i++) utf16[i * 2] = words.charCodeAt(i);
    const ole = new Uint8Array([
      0xd0,
      0xcf,
      0x11,
      0xe0,
      0xa1,
      0xb1,
      0x1a,
      0xe1,
      0,
      0,
      ...utf16,
      0,
      0,
    ]);
    expect(docTextRuns(ole)).toContain(words);
    expect(sniffAttachment('application/msword', ole)).toBe(true);
    expect(sniffAttachment('application/msword', new Uint8Array([1, 2, 3, 4]))).toBe(false);
    const env = { AI_FAKE: '1', APP_ENV: 'test' } as Bindings;
    const got = await extractAttachment(env, ole.buffer, 'application/msword', 'old.doc');
    expect(got.text).toContain('SI unit of force');
  });

  it('uploads a CSV and keeps it as a table', async () => {
    const res = await exports.default.fetch(
      new Request(
        `${TEST_ORIGIN}/api/schools/${seed.schoolA}/ai/attachments?${new URLSearchParams({ fileName: 'marks.csv' })}`,
        {
          method: 'POST',
          headers: {
            cookie: sessionCookie(await sessionFor(seed.users.aTeacher)),
            origin: TEST_ORIGIN,
            'content-type': 'text/csv',
          },
          body: 'Roll,Name,Marks\n1,Ravi,30\n2,Priya,28\n',
        },
      ),
    );
    expect(res.status).toBe(200);
    const { attachment } = (await res.json()) as { attachment: AiAttachment };
    expect(attachment).toMatchObject({ status: 'ready', contentType: 'text/csv' });
    const saved = await row<{ text: string }>(
      'select text from ai_attachments where id = ?',
      attachment.id,
    );
    expect(saved?.text).toContain('| Roll | Name | Marks |');
    expect(saved?.text).toContain('| 2 | Priya | 28 |');
  });
});
