import { adminLabChecks } from './admin-labs';
import type { SmokeContext } from './online-exam';
import { platformChecks } from './platform';
import { platformToolChecks } from './platform-tools';

const TEACHER_EMAIL = 'smoke-colleague@example.com';
const INVITEE_EMAIL = 'smoke-invitee@example.com';

/**
 * Smoke checks for Settings and Admin: the owner makes a staff code, a
 * colleague joins with it as a teacher, and the operator raises the school's
 * AI limit.
 */
export async function settingsChecks(ctx: SmokeContext) {
  const { page, base, check } = ctx;
  let code = '';

  await check('the owner names themselves and makes a staff code', async () => {
    await page.goto(`${base}/app/settings`);
    await page.getByRole('heading', { name: 'Settings', exact: true }).waitFor();
    await page.getByLabel('Your name').fill('Smoke Owner');
    await page.getByRole('button', { name: 'Save', exact: true }).first().click();
    await page.getByText('Saved.').first().waitFor();
    await page.getByRole('button', { name: 'Team', exact: true }).click();
    await page.getByRole('button', { name: 'Make a code' }).click();
    const shown = page.locator('span.font-mono');
    await shown.waitFor();
    code = (await shown.textContent()) ?? '';
    if (!/^[A-Z2-9]{5}-[A-Z2-9]{5}$/.test(code)) throw new Error(`staff code: ${code}`);
  });

  await check('a colleague joins the school with the staff code', async () => {
    const context = await ctx.browser.newContext();
    const colleague = await context.newPage();
    ctx.watch(colleague);
    try {
      await ctx.signIn(colleague, TEACHER_EMAIL);
      await colleague.goto(`${base}/app/`);
      await colleague
        .getByRole('button', { name: /teacher/i })
        .first()
        .click();
      await colleague.waitForURL(/\/app\/ai-chat$/);
      await colleague.goto(`${base}/app/settings/institutes`);
      await colleague.getByLabel('Staff code').fill(code);
      await colleague.getByRole('button', { name: 'Check code' }).click();
      await colleague.getByRole('button', { name: 'Join Smoke School as a teacher' }).click();
      await colleague.getByText('You are now a teacher at Smoke School.').waitFor();
      await colleague.getByText('Teacher', { exact: true }).first().waitFor();
    } finally {
      await context.close();
    }
  });

  await check('the owner sees the colleague and the operator sets the AI limit', async () => {
    await page.goto(`${base}/app/settings/team`);
    await page
      .getByRole('combobox', { name: /Role for/ })
      .first()
      .waitFor();
    await page.goto(`${base}/app/admin`);
    await page.getByRole('heading', { name: 'Overview' }).waitFor();
    await page
      .getByRole('navigation', { name: 'Admin' })
      .getByRole('button', { name: 'Business', exact: true })
      .click();
    await page.waitForURL(/\/app\/admin\/schools$/);
    await page.getByRole('button', { name: /Smoke School/ }).click();
    await page.getByRole('heading', { name: /^Members \(\d+\)$/ }).waitFor();
    await page.getByLabel('Monthly AI limit (US$)').fill('12.50');
    await page.getByRole('button', { name: 'Save limit' }).click();
    await page.getByText(/of \$12\.50 this month/).waitFor();
  });

  await check('the owner invites a teacher by email and they accept', async () => {
    await page.goto(`${base}/app/settings/team`);
    await page.getByLabel('Email address').fill(INVITEE_EMAIL);
    await page.getByRole('button', { name: 'Send invitation' }).click();
    await page.getByText(/^Invitation (sent|saved)/).waitFor();
    await page.getByText(INVITEE_EMAIL).waitFor();
    const context = await ctx.browser.newContext();
    const invitee = await context.newPage();
    ctx.watch(invitee);
    try {
      await ctx.signIn(invitee, INVITEE_EMAIL);
      await invitee.goto(`${base}/app/`);
      await invitee
        .getByRole('button', { name: /teacher/i })
        .first()
        .click();
      await invitee.waitForURL(/\/app\/ai-chat$/);
      await invitee.goto(`${base}/app/settings/institutes`);
      await invitee.getByText(/invited you to Smoke School as Teacher/).waitFor();
      await invitee.getByRole('button', { name: 'Accept' }).click();
      await invitee.getByRole('button', { name: 'Accept' }).waitFor({ state: 'detached' });
      await invitee.getByText('Smoke School').first().waitFor();
    } finally {
      await context.close();
    }
  });

  await check('the operator sees the overview and the mock tests', async () => {
    await page.goto(`${base}/app/admin`);
    await page
      .getByRole('navigation', { name: 'Admin' })
      .getByRole('button', { name: 'Overview', exact: true })
      .click();
    await page.getByText('People signed up').waitFor();
    await page
      .getByRole('navigation', { name: 'Admin' })
      .getByRole('button', { name: 'Mock tests', exact: true })
      .click();
    await page.getByRole('checkbox', { name: 'Published: Smoke Mock Test' }).waitFor();
  });
  // KiwiTeach's own branding and prompts (platform.ts).
  await platformChecks(ctx);
  await adminLabChecks(ctx);
  await platformToolChecks(ctx);
}
