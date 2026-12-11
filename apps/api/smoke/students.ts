import type { BrowserContext } from 'playwright';
import type { SmokeContext } from './online-exam';

const STUDENT_EMAIL = 'smoke-student@example.com';

/**
 * Smoke checks for students: a teacher makes a class and pastes a roster; a
 * student (a second account, in its own browser context) signs in, joins with
 * the class code and is linked by email. Online tests are only for students
 * of the school, so this runs before the online test checks. Returns the
 * student's signed-in browser, and the class page for reportChecks.
 */
export async function classChecks(
  ctx: SmokeContext,
): Promise<{ studentContext: BrowserContext | null; classUrl: string }> {
  const { page, base, check } = ctx;
  let code = '';
  let classUrl = '';
  let studentContext: BrowserContext | null = null;

  await check('a teacher makes a class and pastes a roster', async () => {
    await page.goto(`${base}/app/students`);
    await page.getByRole('heading', { name: 'Student directory' }).waitFor();
    await page.getByRole('button', { name: 'New class' }).click();
    await page.getByLabel('Class name').fill('Smoke 12A');
    await page.getByRole('button', { name: 'Add class' }).click();
    await page.getByRole('heading', { name: 'Smoke 12A' }).waitFor();
    // biome-ignore lint/performance/useDomNodeTextContent: Playwright's locator, not a DOM node.
    code = (await page.locator('p.font-mono').innerText()).replace('-', '').trim();
    if (!/^[A-Z2-9]{10}$/.test(code)) throw new Error(`bad class code: ${code}`);

    await page.getByRole('button', { name: 'Bulk import' }).click();
    await page
      .getByRole('textbox', { name: 'Paste from a spreadsheet' })
      .fill('Name\tRoll No\tEmail\nAsha Smoke\t1\t\nSmoke Student\t2\tsmoke-student@example.com');
    await page.getByText('2 students ready to add').waitFor();
    await page.getByRole('button', { name: 'Add 2 students' }).click();
    await page.getByText('Added 2 students.').waitFor();
    await page.getByRole('button', { name: 'Done' }).click();
    await page.getByRole('cell', { name: 'Asha Smoke' }).waitFor();
    classUrl = page.url();
  });

  await check('a student signs in and joins the class with its code', async () => {
    const context = await ctx.browser.newContext();
    studentContext = context;
    const student = await context.newPage();
    ctx.watch(student);
    await ctx.signIn(student, STUDENT_EMAIL);
    await student.goto(`${base}/app/`);
    await student
      .getByRole('button', { name: /student/i })
      .first()
      .click();
    await student.waitForURL(/\/app\/online-tests$/);
    await student.getByLabel('Enter a test code or class code').fill(code);
    await student.getByRole('button', { name: 'Open test' }).click();
    await student.getByRole('heading', { name: 'Join Smoke 12A' }).waitFor();
    await student.getByRole('button', { name: 'Join class' }).click();
    await student.getByText('You joined Smoke 12A at Smoke School.').waitFor();
    await student.close();
  });

  await check('the roster shows the joined student', async () => {
    await page.reload();
    await page.getByText('Joined', { exact: true }).waitFor();
  });
  return { studentContext, classUrl };
}

/** After the online test: the class report shows the test the student took. */
export async function reportChecks(ctx: SmokeContext, classUrl: string) {
  const { page, check } = ctx;
  await check('the class report shows the online test taken', async () => {
    await page.goto(classUrl);
    await page.getByText('Joined', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Reports' }).click();
    await page.waitForURL(/\/app\/reports\//);
    await page.getByRole('columnheader', { name: /Smoke online source/ }).waitFor();
    await page.getByRole('button', { name: 'Smoke Student' }).click();
    await page.getByRole('heading', { name: 'Smoke Student' }).waitFor();
    await page.getByText('Tests taken').waitFor();
  });
}
