import Stripe from 'stripe'
import { adminDb, type Owner } from './auth.js'

/**
 * Subscriptions. One monthly plan, sold through Stripe Checkout, with a free
 * trial the first time someone subscribes. Stripe is the source of truth: its
 * webhook (stripe-webhook.ts) copies each subscription's status into the
 * `billing` table, and every server route reads access from there.
 *
 * Settings (server only):
 *   STRIPE_SECRET_KEY      restricted key (rk_…) or secret key (sk_…)
 *   STRIPE_PRICE_ID        the monthly Price (price_…)
 *   STRIPE_WEBHOOK_SECRET  signing secret of the webhook endpoint (whsec_…)
 *   STRIPE_TRIAL_DAYS      optional, default 7
 */

let client: Stripe | null = null
export function stripe(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY
  if (!key) return null
  client ??= new Stripe(key)
  return client
}

// GUESS: 7 days. Change with STRIPE_TRIAL_DAYS, no code change needed.
export const trialDays = () => {
  const n = Number(process.env.STRIPE_TRIAL_DAYS ?? 7)
  return Number.isFinite(n) && n >= 0 ? Math.min(Math.floor(n), 730) : 7
}

/** Subscription statuses that keep the app unlocked. past_due gives a short grace period while Stripe retries the card. */
const UNLOCKED = new Set(['trialing', 'active', 'past_due'])

export type BillingRow = {
  user_id: string
  stripe_customer_id: string
  subscription_id: string | null
  status: string | null
  price_id: string | null
  trial_end: string | null
  current_period_end: string | null
  cancel_at_period_end: boolean
  had_trial: boolean
}

export type Access = {
  /** may use the app */
  access: boolean
  /** owner: OWNER_EMAIL, never pays. Otherwise Stripe's subscription status, or none. */
  plan: 'owner' | 'none' | string
  /** subscriptions can be bought (Stripe and the server key are set up) */
  open: boolean
  trialEnd: string | null
  periodEnd: string | null
  cancelAtPeriodEnd: boolean
  hasCustomer: boolean
  trialDays: number
}

export const billingReady = () => Boolean(stripe() && process.env.STRIPE_PRICE_ID && adminDb())

export async function readBilling(userId: string): Promise<BillingRow | null> {
  const db = adminDb()
  if (!db) return null
  const { data, error } = await db.from('billing').select('*').eq('user_id', userId).maybeSingle()
  if (error) throw new Error('Could not read your subscription.')
  return data as BillingRow | null
}

export async function getAccess(user: Owner): Promise<Access> {
  const open = billingReady()
  const row = open ? await readBilling(user.id) : null
  const days = row?.had_trial ? 0 : trialDays()
  if (user.isOwner) return { access: true, plan: 'owner', open, trialEnd: null, periodEnd: null, cancelAtPeriodEnd: false, hasCustomer: Boolean(row), trialDays: days }
  return {
    access: Boolean(row?.status && UNLOCKED.has(row.status)),
    plan: row?.status ?? 'none',
    open,
    trialEnd: row?.trial_end ?? null,
    periodEnd: row?.current_period_end ?? null,
    cancelAtPeriodEnd: row?.cancel_at_period_end ?? false,
    hasCustomer: Boolean(row),
    trialDays: days,
  }
}

const iso = (s: number | null | undefined) => (s ? new Date(s * 1000).toISOString() : null)

/** Copy one subscription's current state from Stripe into `billing`, found by its customer. */
export async function syncSubscription(subscriptionId: string) {
  const s = stripe()
  const db = adminDb()
  if (!s || !db) throw new Error('Billing is not configured.')
  const sub = await s.subscriptions.retrieve(subscriptionId)
  const customerId = typeof sub.customer === 'string' ? sub.customer : sub.customer.id
  const item = sub.items.data[0]
  const { data: row, error } = await db.from('billing').select('user_id,subscription_id,status,had_trial').eq('stripe_customer_id', customerId).maybeSingle()
  if (error) throw new Error(`Could not read billing for ${customerId}`)
  if (!row) {
    // A customer this app did not create (made by hand in the Dashboard, say). Nothing to unlock.
    console.warn(`stripe: subscription ${sub.id} belongs to unknown customer ${customerId}`)
    return
  }
  // A user has one current subscription. Ignore an old, ended one if a newer live one is stored.
  const current = row as { subscription_id: string | null; status: string | null; had_trial: boolean }
  if (current.subscription_id && current.subscription_id !== sub.id && current.status && UNLOCKED.has(current.status) && !UNLOCKED.has(sub.status)) return
  const update = await db
    .from('billing')
    .update({
      subscription_id: sub.id,
      status: sub.status,
      price_id: item?.price.id ?? null,
      trial_end: iso(sub.trial_end),
      current_period_end: iso(item?.current_period_end),
      cancel_at_period_end: sub.cancel_at_period_end || Boolean(sub.cancel_at),
      had_trial: current.had_trial || Boolean(sub.trial_start),
      updated_at: new Date().toISOString(),
    })
    .eq('stripe_customer_id', customerId)
  if (update.error) throw new Error(`Could not save billing for ${customerId}`)
}

/** Where Stripe sends people back to: APP_URL if set, otherwise the address this request came in on. */
export const appUrl = (request: Request) => (process.env.APP_URL || new URL(request.url).origin).replace(/\/+$/, '')
