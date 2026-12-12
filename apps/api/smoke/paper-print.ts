import type { SmokeContext } from './online-exam';

/**
 * Smoke checks for printing a class test: the owner sets a footer for papers,
 * then lays out a two-question test (two columns by default, then one), makes paper sets A to D
 * with shuffled options, and sees every set with its own answer key; the
 * layout is still there after a reload.
 */
export async function paperPrintChecks(ctx: SmokeContext) {
  const { page, base, check } = ctx;

  await check('the owner sets a footer for printed papers', async () => {
    await page.goto(`${base}/app/settings/branding`);
    await page.getByLabel('Paper footer text').fill('12 Lake Road · 080 1234');
    await page.getByRole('button', { name: 'Save', exact: true }).last().click();
    await page.getByText('Saved.').waitFor();
  });

  await check('a paper gets a layout and sets A to D, each with an answer key', async () => {
    // Set up through the API from the page (its session). A string, so the
    // script runs as written in the browser.
    await page.goto(`${base}/app/paper-tests`);
    const testId: string = await page.evaluate(`(async () => {
      const me = await (await fetch('/api/me')).json();
      const school = me.schools.find((s) => s.name === 'Smoke School').id;
      // Earlier checks reported a bank question; bring it back so the test has two.
      for (const q of ['310', '311']) {
        for (const reason of ['out_of_syllabus', 'incorrect_figure']) {
          await fetch('/api/schools/' + school + '/question-bank/reports/00000000-0000-4000-8000-000000000' + q + '/' + reason, { method: 'DELETE' });
        }
      }
      const { chapters } = await (await fetch('/api/schools/' + school + '/question-bank/chapters')).json();
      const made = await (await fetch('/api/schools/' + school + '/tests', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: 'Smoke print test', chapters: [{ chapterId: chapters[0].id, count: 2 }] }),
      })).json();
      return school + '/' + made.test.id;
    })()`);
    await page.goto(`${base}/app/paper-tests/${testId}/print`);
    await page.getByRole('heading', { name: 'Answer key · Smoke print test' }).waitFor();
    // Two columns by default, as the old paper; choosing one column is kept.
    if ((await page.getByLabel('Columns').inputValue()) !== '2') throw new Error('not 2 columns');
    await page.locator('.paper-page-rule').first().waitFor();
    await page.getByLabel('Columns').selectOption('1');
    await page.getByLabel('Class', { exact: true }).fill('XI-A');
    await page.getByText('Layout saved').waitFor();
    await page.getByLabel('Shuffle options too').check();
    await page.getByRole('button', { name: 'Make sets' }).click();
    await page.getByText('4 sets, questions and options shuffled.').waitFor();
    await page.getByLabel('Show and print').selectOption('all');
    for (const code of ['A', 'B', 'C', 'D']) {
      await page
        .getByRole('heading', { name: `Answer key · Smoke print test · Set ${code}` })
        .waitFor();
    }
    // Maths renders on the paper.
    await page.locator('.paper-sheet .katex').first().waitFor();
    await page.reload();
    await page.getByText('Class: XI-A').first().waitFor();
    if ((await page.getByLabel('Columns').inputValue()) !== '1') throw new Error('layout lost');
    await page.getByLabel('Cover page with instructions').check();
    await page.getByLabel('OMR sheet').check();
    await page.getByRole('heading', { name: 'Instructions' }).first().waitFor();
    await page
      .getByRole('heading', { name: 'OMR answer sheet · Smoke print test' })
      .first()
      .waitFor();
    await page.getByRole('button', { name: 'All tests' }).click();
    await page.evaluate(
      `fetch('/api/schools/${testId.replace('/', '/tests/')}', { method: 'DELETE' })`,
    );
  });
}
