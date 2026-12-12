import type { SmokeContext } from './online-exam';

/**
 * Smoke check for grading a printed test from its OMR sheets: a teacher
 * uploads a CSV of responses on the test's results page and sees the
 * student's score, matched by roll number.
 */
export async function omrChecks(ctx: SmokeContext) {
  const { page, base, check } = ctx;

  await check('a CSV of OMR responses is graded and matched to the roster', async () => {
    await page.goto(`${base}/app/paper-tests`);
    // Set up through the API from the page (its session): a test, a class, a student.
    const made: { path: string; key: string } = await page.evaluate(`(async () => {
      const json = { 'content-type': 'application/json' };
      const me = await (await fetch('/api/me')).json();
      const school = me.schools.find((s) => s.name === 'Smoke School').id;
      const { chapters } = await (await fetch('/api/schools/' + school + '/question-bank/chapters')).json();
      const made = await (await fetch('/api/schools/' + school + '/tests', {
        method: 'POST', headers: json,
        body: JSON.stringify({ name: 'Smoke OMR test', chapters: [{ chapterId: chapters[0].id, count: 2 }] }),
      })).json();
      const klass = await (await fetch('/api/schools/' + school + '/classes', {
        method: 'POST', headers: json, body: JSON.stringify({ name: 'OMR smoke class' }),
      })).json();
      await fetch('/api/schools/' + school + '/students', {
        method: 'POST', headers: json,
        body: JSON.stringify({ name: 'Omar Smoke', rollNumber: '501', classId: klass.class.id }),
      });
      const key = made.test.questions.map((q) => 'ABCD'[q.correctIndex ?? 0]).join('');
      return { path: school + '/' + made.test.id, key };
    })()`);
    await page.goto(`${base}/app/paper-tests/${made.path}`);
    await page.getByRole('button', { name: 'Results' }).click();
    await page.getByRole('heading', { name: 'Results · Smoke OMR test' }).waitFor();
    await page.getByRole('button', { name: 'Upload responses' }).click();
    await page.getByLabel('Responses file').setInputFiles({
      name: 'responses.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(`Roll No,Answers\n0501,${made.key}\n777,AA\n`),
    });
    await page.getByText('responses.csv: 2 rows to grade.').waitFor();
    await page.getByRole('button', { name: 'Grade and save' }).click();
    await page.getByText('1 matched to students, 1 to match by hand.').waitFor();
    await page.getByRole('button', { name: 'Close', exact: true }).first().click();
    await page.getByRole('cell', { name: 'Omar Smoke' }).waitFor();
    await page.getByText('8 / 8').first().waitFor();
    await page.getByLabel('Student for roll number 777').waitFor();
    await page.getByText('Item analysis').waitFor();
  });
}
