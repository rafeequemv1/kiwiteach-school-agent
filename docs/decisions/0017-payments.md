# 0017 Paid plans with Dodo Payments

Status: accepted (December 2026).

## Context

The old app sold B2B tiers through Dodo Payments: a Vercel function
(`api/dodo-webhook.ts`) verified Dodo's webhooks with the `dodopayments` SDK
and stored `payments` and `subscriptions` rows, but nothing linked a payment
to a school or changed what the school could do. Tiers lived in
`subscription_tiers` (features only, "limits later"), banks per tier in
`subscription_tier_knowledge_base_access`, and the public pricing page read a
third copy of the plans. The rebuild needs real plans: paying changes a
school's AI allowance, banks and limits, and nothing else can.

## Decision

**One list of plans**, `packages/shared/src/plans.ts`: Starter (free), Pro
(₹1,999 a month or ₹19,999 a year, bought online) and Enterprise (custom,
set by an operator). Each plan has its price, the pricing-page text, limits
(monthly AI allowance, staff seats, student seats) and feature flags. The
public pricing page (`apps/site`, through the `@kiwiteach/shared/plans`
export, which has no imports) and the app read the same list.

**Entitlements.** `school_plans` holds each school's current plan (no row:
Starter). Applying a plan is one D1 batch (`apps/api/src/billing/apply.ts`):
the plan row, and when the plan changes, `ai_budgets` set to the plan's AI
allowance (renewals do not reset an operator's later adjustment). Banks come
with the plan through the view: `school_question_banks` now also includes
`plan_question_banks` for the school's plan, so an upgrade grants and a
downgrade takes away at once, without touching per-school grants (0005).
Seat limits are enforced (December 2026, `apps/api/src/billing/limits.ts`):
adding staff (invitations, which hold a seat while open, accepting one, the
staff code, promoting a student, restoring a suspended teacher) answers 409
`staff_seats_full`, and adding roster students (one, an import, the AI
chat's add_students, a class code) past the plan answers 409
`student_seats_full`, with an Upgrade link in the app. Nobody already in a
school is removed after a downgrade. Feature flags are enforced too:
`onlineExams` (publishing or copying an online exam), `reports` (class
reports) and `studentProfiles` (a student's report) answer 403
`plan_feature`; `prioritySupport` has nothing in the app to gate. Demo
schools are put on Pro so the demo shows everything.

**Checkout.** Settings > Plan & billing (owners and admins, permission
`billing.manage`) shows the plan, usage against its limits, the plans and
payments. Upgrade calls `POST /api/schools/:id/billing/checkout`, which
creates a Dodo checkout session (`POST {DODO_API_BASE}/checkouts`) for the
plan's product, with `school_id`, `user_id`, `plan` and `interval` in its
metadata, records it in `billing_checkouts`, and sends the browser to Dodo.
Dodo returns to `/app/settings/billing?checkout=done`, which only waits: it
polls until the webhook has changed the plan. A school with a live Dodo
subscription cannot start another (changing or cancelling goes through the
link in Dodo's receipt, or us).

**Webhook.** `POST /api/public/billing/dodo-webhook`: no session, exempt
from the origin check and the per-IP limit, because the signature is the
check. Standard Webhooks, as the old app's SDK verified them: HMAC-SHA256
of `${webhook-id}.${webhook-timestamp}.${raw body}` with the base64 key after
`whsec_`, any `v1,` signature in `webhook-signature` may match (compared in
constant time), and the timestamp must be within 5 minutes either way.
Each applied delivery's `webhook-id` goes into `billing_events` in the same
batch as its changes, so a retry or replay changes nothing. The school is
the event's `metadata.school_id`, else found by the subscription, payment
or checkout id we already hold (guard `secret` columns). Events:

- `subscription.active` / `renewed` / `updated` / `plan_changed` with status
  active: record the subscription, apply its plan, complete open checkouts.
- `subscription.on_hold`: the plan stays, marked on hold (Dodo retries).
- `subscription.cancelled` / `failed` / `expired`: back to Starter, if this
  subscription is the school's current plan.
- `payment.*`: record the payment; `refund.succeeded`: mark it refunded.
- An event older than the one applied last is recorded but changes nothing.
  An event for our product whose school cannot be found yet answers 409, so
  Dodo retries; products that are not ours are acknowledged and ignored.

**Operators** (Admin > Billing, and each school in Admin > Schools): recent
subscriptions and payments, set a school's plan by hand with a reason
(`audit_log`, `platform.plan`), note why a payment was refunded (refunds are
made in Dodo's dashboard), and choose the banks each plan includes.

**Settings.** Secrets: `DODO_API_KEY`, `DODO_WEBHOOK_SECRET`. Vars:
`DODO_API_BASE` (`https://test.dodopayments.com`, later
`https://live.dodopayments.com`) and `DODO_PRODUCT_PRO_MONTHLY`,
`DODO_PRODUCT_PRO_YEARLY`. As with Google sign-in, half of them never takes
the app down: payment is simply off (Upgrade hidden, the webhook answers
503) and the log says which names are missing.

## Owner steps

1. In Dodo Payments (test mode first), create two subscription products:
   "KiwiTeach Pro monthly" (₹1,999, every month) and "KiwiTeach Pro yearly"
   (₹19,999, every year). Copy their product ids (`pdt_...`).
2. In `apps/api/wrangler.jsonc`, set `DODO_PRODUCT_PRO_MONTHLY` and
   `DODO_PRODUCT_PRO_YEARLY` to those ids, and keep `DODO_API_BASE` at
   `https://test.dodopayments.com`. Deploy. (Vars belong in wrangler.jsonc:
   a deploy replaces variables set only in the dashboard.)
3. In Dodo > Developer > Webhooks, add the endpoint
   `https://kiwiteach.rafeequemavoor.workers.dev/api/public/billing/dodo-webhook`
   with at least these events: payment.succeeded, payment.failed,
   subscription.active, subscription.renewed, subscription.updated,
   subscription.plan_changed, subscription.on_hold, subscription.cancelled,
   subscription.failed, subscription.expired, refund.succeeded. Copy its
   signing secret (`whsec_...`).
4. In Dodo > Developer > API keys, create an API key.
5. In Cloudflare > Workers > kiwiteach > Settings > Variables and Secrets,
   add `DODO_API_KEY` and `DODO_WEBHOOK_SECRET`, each as type **Secret**.
6. Run the migrations (0033, 0034). Buy Pro with a test card from Settings >
   Plan & billing and check that the plan turns to Pro.
7. To go live: create the same products in live mode, put their ids and
   `https://live.dodopayments.com` in wrangler.jsonc, add a live webhook and
   API key, and replace both secrets with the live ones.

**Changing and cancelling in the app.** A school paying through Dodo can
cancel at the end of the paid period, undo that, or switch plan from Plan &
billing (`POST /api/schools/:id/billing/subscription`): Dodo's
`PATCH /subscriptions/{id}` (`cancel_at_next_billing_date`) and
`POST /subscriptions/{id}/change-plan` (prorated now). Cancel and resume
are mirrored at once; a plan change waits for the webhook, as a purchase
does. These two calls follow Dodo's API reference and are tested against a
fake; check them in Dodo's test mode before going live.

## Not yet

One-time payments without a subscription, invoices in the app, and
Dodo's hosted customer portal (card changes still go through the receipt
link).
