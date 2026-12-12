import { createHmac, randomBytes } from 'node:crypto';
import type { SmokeContext } from './online-exam';

/**
 * Smoke checks for Plan & billing: the owner sees the free plan and Upgrade,
 * then a signed Dodo webhook (as after a real checkout) moves the school to
 * Pro, and the return page shows it. Dodo itself is never called.
 */

const KEY = randomBytes(32);

/** Worker vars that turn online payment on, against an address that does not exist. */
export const billingVars: Record<string, string> = {
  DODO_API_BASE: 'https://dodo.invalid',
  DODO_API_KEY: 'smoke-dodo-key',
  DODO_WEBHOOK_SECRET: `whsec_${KEY.toString('base64')}`,
  DODO_PRODUCT_PRO_MONTHLY: 'pdt_smoke_monthly',
  DODO_PRODUCT_PRO_YEARLY: 'pdt_smoke_yearly',
};

async function sendWebhook(base: string, event: unknown) {
  const id = `msg_${randomBytes(8).toString('hex')}`;
  const timestamp = Math.floor(Date.now() / 1000);
  const body = JSON.stringify(event);
  const signature = createHmac('sha256', KEY).update(`${id}.${timestamp}.${body}`).digest('base64');
  const res = await fetch(`${base}/api/public/billing/dodo-webhook`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'webhook-id': id,
      'webhook-timestamp': String(timestamp),
      'webhook-signature': `v1,${signature}`,
    },
    body,
  });
  if (!res.ok) throw new Error(`webhook: HTTP ${res.status} ${await res.text()}`);
}

export async function billingChecks(ctx: SmokeContext) {
  const { page, base, check } = ctx;

  await check('the owner sees the free plan, usage and Upgrade', async () => {
    await page.goto(`${base}/app/settings/billing`);
    await page.getByRole('heading', { name: 'Plan & billing' }).waitFor();
    await page.getByText('Starter plan').waitFor();
    await page.getByText('Usage this month').waitFor();
    await page.getByRole('button', { name: 'Upgrade to Pro' }).waitFor();
  });

  await check('a signed payment webhook moves the school to Pro', async () => {
    const me = await page.evaluate(async () => (await fetch('/api/me')).json());
    const school = (me as { schools: { id: string; name: string }[] }).schools.find(
      (s) => s.name === 'Smoke School',
    );
    if (!school) throw new Error('no Smoke School');
    await sendWebhook(base, {
      business_id: 'bus_smoke',
      type: 'subscription.active',
      timestamp: new Date().toISOString(),
      data: {
        subscription_id: `sub_smoke_${school.id.slice(0, 8)}`,
        status: 'active',
        product_id: 'pdt_smoke_monthly',
        customer: { customer_id: 'cus_smoke' },
        metadata: { school_id: school.id },
        next_billing_date: new Date(Date.now() + 30 * 86_400_000).toISOString(),
        cancel_at_next_billing_date: false,
        recurring_pre_tax_amount: 199900,
        currency: 'INR',
      },
    });
    await page.goto(`${base}/app/settings/billing?checkout=done`);
    await page.getByText('Pro plan').waitFor();
    await page.getByText('Payment confirmed. Your school is now on Pro.').waitFor();
    await page.getByText(/of \$50\.00/).waitFor();
    // Paying through Dodo: cancel and change plan are offered in the app.
    await page.getByRole('button', { name: 'Cancel at the end of this period' }).waitFor();
    await page.getByRole('button', { name: 'Change plan' }).waitFor();
  });
}
