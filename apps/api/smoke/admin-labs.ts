import type { SmokeContext } from './online-exam';

/**
 * Smoke checks for the admin labs: the LaTeX lab finds a broken formula,
 * the SMILES lab draws a structure, the architecture page lists the
 * database, the DB assistant answers, and an operator's platform skill
 * shows in the teacher's Skills settings, ready to install.
 */
export async function adminLabChecks(ctx: SmokeContext) {
  const { page, base, check } = ctx;
  const open = async (name: string) => {
    await page
      .getByRole('navigation', { name: 'Admin' })
      .getByRole('button', { name, exact: true })
      .click();
  };

  await check('the LaTeX lab previews text and names a broken formula', async () => {
    await page.goto(`${base}/app/admin`);
    await open('LaTeX lab');
    await page.getByLabel('Question text').fill('Energy $\\frac{1}{2}mv^2$ and $x^{2$');
    await page.getByText("KaTeX could not parse: Expected '}'", { exact: false }).waitFor();
    await page.getByLabel('Question text').fill('Energy $\\frac{1}{2}mv^2$');
    await page.getByText('Renders cleanly.').waitFor();
  });

  await check('the SMILES lab draws a structure in the browser', async () => {
    await open('SMILES lab');
    const drawn = page.getByRole('img', { name: 'Oc1ccccc1' }).first();
    await drawn.waitFor();
    for (let i = 0; i < 50; i++) {
      if ((await drawn.locator('line, path, polygon').count()) > 0) return;
      await page.waitForTimeout(100);
    }
    throw new Error('no bonds drawn');
  });

  await check('the architecture page maps the database from the code', async () => {
    await open('App architecture');
    await page.getByRole('img', { name: 'AI chat request flow' }).waitFor();
    await page.getByText('platform_skills', { exact: true }).waitFor();
  });

  await check('the DB assistant answers with its fixed tools', async () => {
    await open('DB assistant');
    await page
      .getByRole('textbox', { name: /How many teachers/ })
      .fill('Schools? [[tool:school_counts {"limit":3}]]');
    await page.getByRole('button', { name: 'Ask', exact: true }).click();
    await page.getByText('Data from Schools and members').waitFor();
  });

  await check('an operator publishes a platform skill and a teacher can install it', async () => {
    await open('Skills catalog');
    await page.getByRole('button', { name: 'New skill' }).click();
    await page.getByLabel('Name', { exact: true }).fill('Smoke exit ticket');
    await page.getByLabel('Instructions for the assistant').fill('Three exit-ticket questions.');
    await page.getByRole('button', { name: 'Save skill' }).click();
    await page.getByText('Smoke exit ticket').waitFor();
    await page.goto(`${base}/app/skills`);
    await page.getByRole('button', { name: 'Install: Smoke exit ticket' }).click();
    await page.getByText('Installed', { exact: true }).waitFor();
  });
}
