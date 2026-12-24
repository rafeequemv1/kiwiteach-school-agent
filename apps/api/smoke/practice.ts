import type { BrowserContext, Page } from 'playwright';
import type { SmokeContext } from './online-exam';

/** The chapter seeded for practice (smoke.ts), apart from the one the other checks use. */
export const PRACTICE_CHAPTER = 'Smoke Practice Chapter';

/** Only the panel inside the app scrolls, never the page around it. */
export async function pageStaysStill(page: Page) {
  const size = page.viewportSize();
  await page.setViewportSize({ width: 1280, height: 400 });
  const spill = await page.evaluate<number>(
    'document.documentElement.scrollHeight - window.innerHeight',
  );
  if (spill > 0) {
    // The elements that reach below the window, to say what to fix.
    const low = await page.evaluate<string>(
      '[...document.querySelectorAll("body *")].filter((e) => { let p = e; while ((p = p.parentElement)) if (/auto|scroll|hidden/.test(getComputedStyle(p).overflowY)) return false; return e.getBoundingClientRect().bottom > innerHeight; }).map((e) => e.tagName + "." + String(e.getAttribute("class")).slice(0, 70)).slice(-6).join(" | ")',
    );
    throw new Error(`the whole page scrolls by ${spill}px at ${page.url()}: ${low}`);
  }
  if (size) await page.setViewportSize(size);
}

/**
 * The student (signed in by classChecks) makes a practice set and sees
 * instant feedback and a score.
 */
export async function practiceChecks(ctx: SmokeContext, studentContext: BrowserContext | null) {
  const { base, check } = ctx;
  await check('a student practises a chapter with instant feedback', async () => {
    if (!studentContext) throw new Error('the class checks did not sign the student in');
    const student = await studentContext.newPage();
    ctx.watch(student);
    await student.goto(`${base}/app/mock-tests`);
    await student.getByRole('button', { name: 'Start practising' }).click();
    await student.waitForURL(/\/app\/mock-tests\/practice$/);
    await student.getByRole('combobox', { name: /^Class/ }).selectOption('Class 11');
    await student.getByRole('combobox', { name: /^Subject/ }).selectOption('Physics');
    await student.getByRole('checkbox', { name: new RegExp(PRACTICE_CHAPTER) }).check();
    await student.getByRole('button', { name: 'Start practice' }).click();
    await student.waitForURL(/\/practice\/[^/]+\/[^/]+$/);
    await student.getByText('0 of 3 answered', { exact: false }).waitFor();
    await pageStaysStill(student);
    await student.getByRole('article').first().getByRole('radio').first().click({ force: true });
    await student
      .getByText(/^(Right!|Not quite)/)
      .first()
      .waitFor();
    await student.getByRole('button', { name: 'Finish and see score' }).click();
    await student.getByText(/You scored \d+ out of 3/).waitFor({ timeout: 10_000 });
    await pageStaysStill(student);
    await student.getByRole('button', { name: 'All practice' }).click();
    await student.getByRole('heading', { name: 'Your practice' }).waitFor();
    await student.close();
  });
}

/** The teacher switches the chapter off in Syllabus, and writes a note on the report card. */
export async function syllabusReportChecks(ctx: SmokeContext, classUrl: string) {
  const { page, base, check } = ctx;

  await check('a teacher leaves a chapter out in Syllabus', async () => {
    await page.goto(`${base}/app/students`);
    await page.getByRole('button', { name: 'Syllabus' }).click();
    await page.waitForURL(/\/syllabus$/);
    const toggle = page.getByRole('switch', { name: `Include ${PRACTICE_CHAPTER}` });
    if ((await toggle.getAttribute('aria-checked')) !== 'true') throw new Error('not included');
    await toggle.click();
    await page.getByText('1 left out').waitFor();
    await toggle.click();
    await page.getByText('0 left out').waitFor();
  });

  await check('no app page scrolls as a whole, only its panel', async () => {
    for (const path of [
      'overview',
      'question-bank-review',
      'paper-tests',
      'students',
      'settings',
      'admin/flags',
      'admin/question-db',
      'admin/users',
    ]) {
      await page.goto(`${base}/app/${path}`);
      await page.waitForLoadState('networkidle');
      await pageStaysStill(page);
    }
  });

  await check('the report card shows practice and keeps a note for parents', async () => {
    await page.goto(classUrl);
    await page.getByRole('button', { name: 'Reports' }).click();
    await page.waitForURL(/\/app\/reports\//);
    await page.getByRole('button', { name: 'Smoke Student' }).click();
    await page.getByRole('heading', { name: 'Self-practice' }).waitFor();
    await page.getByText(/^1 sets, 3 questions/).waitFor();
    await page.getByRole('textbox', { name: 'Note for parents' }).fill('Practise daily.');
    await page.getByRole('button', { name: 'Save note' }).click();
    await page.getByText(/^Saved by /).waitFor();
  });
}
