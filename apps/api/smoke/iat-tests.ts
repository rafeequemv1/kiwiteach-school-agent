import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { SmokeContext } from './online-exam';

/** The IAT mock test series: a whole mock taken signed in, and its printable file. */

const q = (s: string) => `'${s.replace(/'/g, "''")}'`;

/** Stand-ins for the first full mock's questions, and its PDF, in the local database. */
export function seedIatMock(dir: string, wrangler: (args: string[], dir: string) => void) {
  const tests = JSON.parse(readFileSync('src/lib/iat-tests.json', 'utf8')) as { ids: string[] }[];
  const subjects = ['biology', 'chemistry', 'mathematics', 'physics'];
  const options = JSON.stringify(['A', 'B', 'C', 'D'].map((l) => ({ label: l, text: `${l} one` })));
  const sql = (tests[0]?.ids ?? [])
    .map((id, i) => {
      const meta = { upload_set: 'kt-iat-bank-1', chapter: 'Cells', chapter_slug: 'cells' };
      return `insert or ignore into questions (id, exam_id, subject, stem, options, answer, explanation, source, status, meta)
  select ${q(id)}, id, ${q(subjects[Math.floor(i / 15)] ?? 'physics')}, 'IAT smoke question ${i + 1}', ${q(options)}, '{"index":0}', 'Because.', 'kiwiteach', 'verified', ${q(JSON.stringify(meta))} from exams where slug = 'iiser-iat';
insert or ignore into question_exams (question_id, exam_id) select ${q(id)}, id from exams where slug = 'iiser-iat';`;
    })
    .join('\n');
  const file = join(dir, 'iat.sql');
  writeFileSync(file, sql);
  wrangler(['d1', 'execute', 'DB', '--local', '--file', file], dir);
  const pdf = join(dir, 'mock.pdf');
  writeFileSync(pdf, '%PDF-1.4\n%%EOF\n');
  const key = 'kiwiteach-files/mock-pdf/iat-full-mock-1.pdf';
  wrangler(['r2', 'object', 'put', key, '--local', '--file', pdf], dir);
}

export async function iatTestChecks({ page, base, check }: SmokeContext) {
  await check('a signed-in person takes a whole IAT mock and sees the score', async () => {
    await page.goto(`${base}/iiser/mock-test`);
    await page.getByRole('link', { name: 'Start IAT mock test 1' }).click();
    await page.getByText('of 60').first().waitFor();
    // The paper's own order (Biology first), as in its PDF.
    await page.getByText('IAT smoke question 1', { exact: true }).waitFor();
    // Flagging during the test: letters typed in the note choose no option.
    await page.getByRole('button', { name: 'Flag a problem with this question' }).click();
    await page.getByLabel('What is wrong?').selectOption('wrong_figure');
    await page.getByLabel('Add a note (optional)').fill('');
    await page.getByLabel('Add a note (optional)').press('b');
    if (process.env.SMOKE_SHOTS) {
      await page.screenshot({ path: `${process.env.SMOKE_SHOTS}/site-flag.png` });
    }
    await page.getByRole('button', { name: 'Send flag' }).click();
    await page.getByRole('button', { name: 'Question flagged' }).waitFor();
    if ((await page.locator('input[type=radio]:checked').count()) > 0) {
      throw new Error('typing a note chose an option');
    }
    await page.keyboard.press('a');
    await page.getByRole('button', { name: 'Submit test' }).click();
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: /submit/i })
      .click();
    await page.getByText('/ 240').first().waitFor();
    if (process.env.SMOKE_SHOTS) {
      await page.screenshot({ path: `${process.env.SMOKE_SHOTS}/iat-result.png` });
    }
  });

  await check('a signed-in person gets the IAT mock test PDF', async () => {
    const res = await page.evaluate(async () => {
      const r = await fetch('/api/content/iat-pdf/iat-full-mock-1?download=1');
      return `${r.status} ${r.headers.get('content-disposition')}`;
    });
    if (!res.startsWith('200 attachment')) throw new Error(res);
  });

  await check('the IAT mock pages answer', async () => {
    for (const path of ['1', 'chapter-wise', 'book']) {
      const res = await page.goto(`${base}/iiser/mock-test/${path}`);
      if (!res?.ok()) throw new Error(`${path}: HTTP ${res?.status()}`);
    }
  });
}
