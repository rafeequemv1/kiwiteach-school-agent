import { ApiError } from '../errors';
import { errorFields, log } from '../log';
import type { BillingConfig } from './settings';

/**
 * Dodo Payments' subscription calls, for changing or cancelling from the app:
 * PATCH /subscriptions/{id} with cancel_at_next_billing_date (cancel at the
 * end of the paid period, or undo that), and POST
 * /subscriptions/{id}/change-plan (another product, prorated now). Dodo then
 * sends subscription.updated / plan_changed webhooks, which change the plan.
 */

const unavailable = () =>
  new ApiError(502, 'billing_unavailable', 'Dodo Payments did not take the change. Try again.');

async function send(
  config: BillingConfig,
  method: 'PATCH' | 'POST',
  path: string,
  body: unknown,
): Promise<void> {
  let res: Response;
  try {
    res = await fetch(`${config.apiBase}${path}`, {
      method,
      headers: { authorization: `Bearer ${config.apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
  } catch (err) {
    log('error', 'billing_subscription_failed', errorFields(err));
    throw unavailable();
  }
  if (!res.ok) {
    // The status only: Dodo's error body may repeat the customer's details.
    log('error', 'billing_subscription_refused', { status: res.status });
    throw unavailable();
  }
}

export function setCancelAtPeriodEnd(
  config: BillingConfig,
  subscriptionId: string,
  cancel: boolean,
): Promise<void> {
  return send(config, 'PATCH', `/subscriptions/${encodeURIComponent(subscriptionId)}`, {
    cancel_at_next_billing_date: cancel,
  });
}

export function changePlan(
  config: BillingConfig,
  subscriptionId: string,
  productId: string,
): Promise<void> {
  return send(config, 'POST', `/subscriptions/${encodeURIComponent(subscriptionId)}/change-plan`, {
    product_id: productId,
    quantity: 1,
    proration_billing_mode: 'prorated_immediately',
  });
}
