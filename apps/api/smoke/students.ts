import type { BrowserContext } from 'playwright';
import type { SmokeContext } from './online-exam';

/**
 * Smoke checks for students and reports: a teacher makes a class and pastes a
 * roster; the student from the online test joins with the class code and is
 * linked by email; the class report then shows the test they took.
 */
export async function studentChecks(ctx: SmokeContext, studentContext: BrowserContext | null) {
  const { page, base, check } = ctx;
  let code = '';

  await check('a teacher makes a class and pastes a roster', async () => {
    await page.goto(`${base}/app/students`);
    await page.getByRole('heading', { name: 'All students' }).waitFor();
    await page.getByRole('button', { name: 'New class' }).click();
    await page.getByLabel('Class name').fill('Smoke 12A');
    await page.getByRole('button', { name: 'Add class' }).click();
    await page.getByRole('heading', { name: 'Smoke 12A' }).waitFor();
    // biome-ignore lint/performance/useDomNodeTextContent: Playwright's locator, not a DOM node.
    code = (await page.locator('p.font-mono').innerText()).replace('-', '').trim();
    if (!/^[A-Z2-9]{10}$/.test(code)) throw new Error(`bad class code: ${code}`);

    await page.getByRole('button', { name: 'Paste from a spreadsheet' }).click();
    await page
      .getByRole('textbox', { name: 'Paste from a spreadsheet' })
      .fill('Name\tRoll No\tEmail\nAsha Smoke\t1\t\nSmoke Student\t2\tsmoke-student@example.com');
    await page.getByText('2 students ready to add').waitFor();
    await page.getByRole('button', { name: 'Add 2 students' }).click();
    await page.getByText('Added 2 students.').waitFor();
    await page.getByRole('button', { name: 'Done' }).click();
    await page.getByRole('cell', { name: 'Asha Smoke' }).waitFor();
  });

  await check('the student joins the class with its code', async () => {
    // Signed in already by the online test checks; a second code would be rate limited.
    if (!studentContext) throw new Error('the online test checks did not sign the student in');
    const context = studentContext;
    const student = await context.newPage();
    ctx.watch(student);
    await student.goto(`${base}/app/online-tests`);
    await student.getByLabel('Enter a test code or class code').fill(code);
    await student.getByRole('button', { name: 'Open test' }).click();
    await student.getByRole('heading', { name: 'Join Smoke 12A' }).waitFor();
    await student.getByRole('button', { name: 'Join class' }).click();
    await student.getByText('You joined Smoke 12A at Smoke School.').waitFor();
    await context.close();
  });

  await check('the roster and reports show the joined student', async () => {
    await page.reload();
    await page.getByText('Joined', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Reports' }).click();
    await page.waitForURL(/\/app\/reports\//);
    await page.getByRole('columnheader', { name: /Smoke online source/ }).waitFor();
    await page.getByRole('button', { name: 'Smoke Student' }).click();
    await page.getByRole('heading', { name: 'Smoke Student' }).waitFor();
    await page.getByText('Tests taken').waitFor();
  });
}
