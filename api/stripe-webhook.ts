import type Stripe from 'stripe'
import { json } from './_lib/auth.js'
import { stripe, syncSubscription } from './_lib/billing.js'

/**
 * Stripe calls this whenever a subscription changes: checkout finished, trial
 * ended, renewal paid or failed, cancelled. Each event is checked against
 * STRIPE_WEBHOOK_SECRET, then the subscription is re-read from Stripe and
 * copied into `billing`. Re-reading (instead of trusting the event body) makes
 * events safe to receive twice or out of order.
 *
 * Add this endpoint in Stripe: Developers, Webhooks, Add destination,
 * URL https://YOUR-SITE/api/stripe-webhook, with the events listed in EVENTS.
 */
export const EVENTS = [
  'checkout.session.completed',
  'customer.subscription.created',
  'customer.subscription.updated',
  'customer.subscription.deleted',
  'customer.subscription.paused',
  'customer.subscription.resumed',
  'invoice.paid',
  'invoice.payment_failed',
  'charge.dispute.created',
  'charge.refunded',
  'radar.early_fraud_warning.created',
] as const

const id = (v: string | { id: string } | null | undefined) => (v == null ? null : typeof v === 'string' ? v : v.id)

/** The subscription an invoice belongs to (on current API versions it sits under parent.subscription_details). */
const invoiceSubscription = (inv: Stripe.Invoice) => id(inv.parent?.subscription_details?.subscription)

/** For refunds, disputes and fraud warnings: charge → invoice payment → invoice → subscription. */
async function subscriptionForCharge(s: Stripe, chargeId: string | null) {
  if (!chargeId) return null
  const charge = await s.charges.retrieve(chargeId)
  const pi = id(charge.payment_intent)
  if (!pi) return null
  const payments = await s.invoicePayments.list({ payment: { type: 'payment_intent', payment_intent: pi }, limit: 1 })
  const invoiceId = id(payments.data[0]?.invoice)
  if (!invoiceId) return null
  return invoiceSubscription(await s.invoices.retrieve(invoiceId))
}

export async function POST(request: Request) {
  const s = stripe()
  const secret = process.env.STRIPE_WEBHOOK_SECRET
  if (!s || !secret) return json({ error: 'Billing is not configured.' }, 503)
  const signature = request.headers.get('stripe-signature')
  if (!signature) return json({ error: 'Missing signature.' }, 400)

  let event: Stripe.Event
  try {
    event = await s.webhooks.constructEventAsync(await request.text(), signature, secret)
  } catch {
    return json({ error: 'Bad signature.' }, 400)
  }

  try {
    const o = event.data.object as unknown
    switch (event.type) {
      case 'checkout.session.completed': {
        const sub = id((o as Stripe.Checkout.Session).subscription)
        if (sub) await syncSubscription(sub)
        break
      }
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted':
      case 'customer.subscription.paused':
      case 'customer.subscription.resumed':
        await syncSubscription((o as Stripe.Subscription).id)
        break
      case 'invoice.paid':
      case 'invoice.payment_failed': {
        const sub = invoiceSubscription(o as Stripe.Invoice)
        if (sub) await syncSubscription(sub)
        break
      }
      case 'charge.dispute.created':
      case 'charge.refunded':
      case 'radar.early_fraud_warning.created': {
        // Logged for the owner to act on in the Stripe Dashboard (refund, cancel, respond to the dispute).
        // The subscription is re-synced so a cancellation made there shows up here too.
        const chargeId = event.type === 'charge.refunded' ? (o as Stripe.Charge).id : id((o as Stripe.Dispute | Stripe.Radar.EarlyFraudWarning).charge)
        const sub = await subscriptionForCharge(s, chargeId)
        console.warn(`stripe: ${event.type} on charge ${chargeId}${sub ? ` (subscription ${sub})` : ''}`)
        if (sub) await syncSubscription(sub)
        break
      }
    }
  } catch (e) {
    // A 500 makes Stripe retry the event later.
    console.error('stripe webhook', event.type, e)
    return json({ error: 'Could not process the event.' }, 500)
  }
  return json({ received: true })
}
