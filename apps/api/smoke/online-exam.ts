import type { Browser, BrowserContext, Page } from 'playwright';

/**
 * Smoke checks for online tests: a teacher publishes a class test online, a
 * student (a second account, in its own browser context) joins with the code,
 * answers, submits and sees the result; the teacher sees it come in.
 */

export interface SmokeContext {
  page: Page;
  browser: Browser;
  base: string;
  chapter: string;
  check: (name: string, fn: () => Promise<void>) => Promise<void>;
  watch: (page: Page) => void;
  signIn: (page: Page, email: string) => Promise<void>;
}

const STUDENT_EMAIL = 'smoke-student@example.com';

/** Runs the checks; returns the student's signed-in browser for later checks. */
export async function onlineExamChecks(ctx: SmokeContext): Promise<BrowserContext | null> {
  const { page, base, check } = ctx;
  let code = '';
  let studentContext: BrowserContext | null = null;

  await check('a teacher publishes a class test as an online test', async () => {
    await page.goto(`${base}/app/paper-tests`);
    await page.getByRole('button', { name: 'New test' }).first().click();
    await page.getByLabel('Test name').fill('Smoke online source');
    await page.getByRole('button', { name: new RegExp(ctx.chapter) }).click();
    await page.getByLabel('Questions').fill('1');
    await page.getByRole('button', { name: 'Create test (1 questions)' }).click();
    await page.getByRole('button', { name: 'Print' }).waitFor({ timeout: 10_000 });

    await page.getByRole('link', { name: 'Online Tests' }).click();
    await page.waitForURL(/\/app\/online-exams$/);
    await page.getByRole('button', { name: 'New online test' }).first().click();
    await page.getByLabel('Class test').selectOption({ label: 'Smoke online source (1)' });
    // Open it a minute ago, in the browser's own time zone.
    // A string, not a function: tsx would add helpers the page does not have.
    const opens = await page.evaluate<string>(
      `(() => { const d = new Date(Date.now() - 60000); const p = (n) => String(n).padStart(2, '0');
        return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' +
          p(d.getHours()) + ':' + p(d.getMinutes()); })()`,
    );
    await page.getByLabel('Opens').fill(opens);
    await page.getByLabel('Show each student their result when they submit').check();
    await page.getByRole('button', { name: 'Publish online test' }).click();
    await page.getByRole('heading', { name: 'Smoke online source' }).waitFor();
    // biome-ignore lint/performance/useDomNodeTextContent: Playwright's locator, not a DOM node.
    code = (await page.locator('p.font-mono').innerText()).replace('-', '').trim();
    if (!/^[A-Z2-9]{10}$/.test(code)) throw new Error(`bad code: ${code}`);
  });

  await check('a student joins by code, answers, submits and sees the result', async () => {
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
    await student
      .getByLabel('Enter a test code or class code')
      .fill(`${code.slice(0, 5)}-${code.slice(5)}`);
    await student.getByRole('button', { name: 'Open test' }).click();
    await student.getByRole('button', { name: 'Start test' }).click();
    await student.waitForURL(/\/take$/);
    await student.getByText('Question 1 of 1').waitFor();
    await student.getByRole('radio').nth(1).check({ force: true });
    await student.getByText('Saved').waitFor();
    await student.getByRole('button', { name: 'Submit' }).click();
    await student.getByRole('button', { name: 'Yes, submit' }).click();
    await student.getByText(/You scored -?\d+ out of 4/).waitFor({ timeout: 10_000 });
    await student.getByRole('button', { name: 'Review answers' }).click();
    await student.getByText('Your answer', { exact: true }).first().waitFor({ state: 'attached' });
    await student.close();
  });

  await check('the teacher sees the result come in', async () => {
    await page.reload();
    await page.getByRole('cell', { name: 'Finished' }).waitFor();
    await page.getByText('1 started · 1 finished', { exact: false }).first().waitFor();
  });
  return studentContext;
}
