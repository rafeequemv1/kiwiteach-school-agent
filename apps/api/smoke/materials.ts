import type { SmokeContext } from './online-exam';

/**
 * Study materials and reference questions (decision 0023): the operator
 * uploads a PDF for a chapter, a teacher of a school that can use the
 * collection sees it with the chapter and downloads it through the Worker;
 * then the operator imports a pasted paper into the reference bank.
 */
export async function materialChecks(ctx: SmokeContext) {
  const { page, base, check, chapter } = ctx;
  await check('an operator uploads a study material and a teacher downloads it', async () => {
    await page.goto(`${base}/app/question-bank-review`);
    await page
      .getByRole('navigation', { name: 'Question bank views' })
      .getByRole('button', { name: 'Content', exact: true })
      .click();
    await page.getByRole('button', { name: 'Study materials' }).click();
    const form = page.getByRole('form', { name: 'Add study material' });
    await form.getByLabel('Chapter').selectOption({ label: `Class 11 · ${chapter}` });
    await form.getByLabel('File').setInputFiles({
      name: 'smoke-notes.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4\n% smoke\n%%EOF\n'),
    });
    await form.getByLabel('Title').fill('Smoke chemistry notes');
    await form.getByRole('button', { name: 'Publish' }).click();
    await page.getByText('Smoke chemistry notes').waitFor();

    await page
      .getByRole('navigation', { name: 'Question bank views' })
      .getByRole('button', { name: 'Browse', exact: true })
      .click();
    await page.getByRole('button', { name: new RegExp(chapter) }).click();
    await page.getByRole('button', { name: /Study materials \(1\)/ }).waitFor();
    await page.getByText('Smoke chemistry notes').waitFor();
    const href = await page.getByRole('link', { name: 'Download' }).getAttribute('href');
    if (!href?.startsWith('/api/schools/')) throw new Error(`download link ${href}`);
    const res = await page.evaluate(async (url) => {
      const r = await fetch(url);
      return { status: r.status, type: r.headers.get('content-type'), text: await r.text() };
    }, href);
    if (res.status !== 200 || res.type !== 'application/pdf' || !res.text.startsWith('%PDF')) {
      throw new Error(`download: ${JSON.stringify(res)}`);
    }
  });

  await check('an operator imports a pasted paper into the reference bank', async () => {
    await page
      .getByRole('navigation', { name: 'Question bank views' })
      .getByRole('button', { name: 'Content', exact: true })
      .click();
    await page.getByRole('button', { name: 'Reference questions' }).click();
    await page.getByText('No reference questions match.').waitFor();
    await page.getByRole('button', { name: 'Import a paper' }).click();
    await page.getByText('Or paste the paper’s text').click();
    await page
      .getByLabel('Or paste the paper’s text')
      .fill('1. Smoke reference: molar mass of $\\ce{CO2}$?\n(A) 44\n(B) 28\nAns: A\n');
    await page.getByRole('button', { name: 'Read the text' }).click();
    await page.getByText('1 questions found, 1 ready to save.').waitFor();
    await page.getByLabel('Exam').fill('NEET');
    await page.getByRole('button', { name: 'Save 1 questions' }).click();
    await page.getByText('1 saved, 0 already in the reference bank.').waitFor();
    await page.getByRole('button', { name: 'Back to the list' }).click();
    await page.getByText('Smoke reference: molar mass of').waitFor();
  });
}
