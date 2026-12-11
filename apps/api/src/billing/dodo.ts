import * as z from 'zod';
import { ApiError } from '../errors';
import { errorFields, log } from '../log';
import type { BillingConfig, Product } from './settings';

/**
 * Dodo Payments' REST API, the one call we make: create a checkout session
 * (POST /checkouts, as the old app's `dodopayments` SDK sends it). Everything
 * else arrives by webhook.
 */

const CheckoutSession = z.object({
  session_id: z.string().min(1).max(128),
  checkout_url: z.url({ protocol: /^https$/ }),
});

export interface CheckoutInput {
  product: Product;
  schoolId: string;
  userId: string;
  email: string;
  name: string | null;
  returnUrl: string;
  cancelUrl: string;
}

const unavailable = (cause?: unknown) =>
  new ApiError(502, 'billing_unavailable', 'Payment could not be started. Please try again.', {
    cause,
  });

export async function createCheckout(
  config: BillingConfig,
  input: CheckoutInput,
): Promise<{ sessionId: string; url: string }> {
  const body = {
    product_cart: [{ product_id: input.product.productId, quantity: 1 }],
    customer: { email: input.email, ...(input.name && { name: input.name }) },
    // Copied onto the payment and the subscription, so their webhooks name the school.
    metadata: {
      school_id: input.schoolId,
      user_id: input.userId,
      plan: input.product.plan,
      interval: input.product.interval,
    },
    return_url: input.returnUrl,
    cancel_url: input.cancelUrl,
  };
  let res: Response;
  try {
    res = await fetch(`${config.apiBase}/checkouts`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${config.apiKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
  } catch (err) {
    log('error', 'billing_checkout_failed', errorFields(err));
    throw unavailable(err);
  }
  if (!res.ok) {
    // The status only: Dodo's error body may repeat the customer's details.
    log('error', 'billing_checkout_refused', { status: res.status });
    throw unavailable();
  }
  const parsed = CheckoutSession.safeParse(await res.json().catch(() => null));
  if (!parsed.success) {
    log('error', 'billing_checkout_unreadable', {});
    throw unavailable();
  }
  return { sessionId: parsed.data.session_id, url: parsed.data.checkout_url };
}
