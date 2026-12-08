import { adminDb, json, requireUser } from './_lib/auth.js'
import { appUrl, billingReady, getAccess, readBilling, stripe, trialDays } from './_lib/billing.js'

/**
 * GET: the signed-in user's plan, and the monthly price to show on the paywall.
 * POST { action: 'checkout' }: a Stripe Checkout link for the monthly plan (with a free trial the first time).
 * POST { action: 'portal' }: a Stripe Customer Portal link to change card, see invoices or cancel.
 */

let priceCache: { at: number; label: string | null } | null = null
async function priceLabel() {
  const s = stripe()
  const id = process.env.STRIPE_PRICE_ID
  if (!s || !id) return null
  if (priceCache && Date.now() - priceCache.at < 10 * 60_000) return priceCache.label
  try {
    const p = await s.prices.retrieve(id)
    const amount = p.unit_amount == null ? null : new Intl.NumberFormat('en-US', { style: 'currency', currency: p.currency.toUpperCase() }).format(p.unit_amount / 100)
    const every = p.recurring ? (p.recurring.interval_count > 1 ? ` every ${p.recurring.interval_count} ${p.recurring.interval}s` : ` a ${p.recurring.interval}`) : ''
    priceCache = { at: Date.now(), label: amount ? `${amount}${every}` : null }
  } catch {
    priceCache = { at: Date.now(), label: null }
  }
  return priceCache.label
}

export async function GET(request: Request) {
  const user = await requireUser(request)
  if (user instanceof Response) return user
  try {
    const [access, price] = await Promise.all([getAccess(user), priceLabel()])
    return json({ ...access, owner: user.isOwner, price })
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'Could not read your subscription.' }, 500)
  }
}

const random8 = () => Array.from({ length: 8 }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join('')
const TAG = `life-os-monthly-${random8()}`

export async function POST(request: Request) {
  const user = await requireUser(request)
  if (user instanceof Response) return user
  const s = stripe()
  const db = adminDb()
  if (!billingReady() || !s || !db) return json({ error: 'Subscriptions are not open yet.' }, 503)
  const body = (await request.json().catch(() => null)) as { action?: unknown } | null
  const base = appUrl(request)

  try {
    let row = await readBilling(user.id)

    if (body?.action === 'portal') {
      if (!row) return json({ error: 'There is no subscription on this account yet.' }, 400)
      const portal = await s.billingPortal.sessions.create({ customer: row.stripe_customer_id, return_url: `${base}/#/manage` })
      return json({ url: portal.url })
    }

    if (body?.action !== 'checkout') return json({ error: 'Unknown action.' }, 400)
    const access = await getAccess(user)
    if (access.access && !user.isOwner) return json({ error: 'You already have a subscription. Use Manage billing to change it.' }, 409)

    // One Stripe customer per user, created before checkout so the webhook can find the user from the customer.
    if (!row) {
      const customer = await s.customers.create({ email: user.email, metadata: { supabase_user_id: user.id } }, { idempotencyKey: `customer-${user.id}` })
      const ins = await db.from('billing').upsert({ user_id: user.id, stripe_customer_id: customer.id }, { onConflict: 'user_id', ignoreDuplicates: true })
      if (ins.error) throw new Error('Could not start checkout.')
      row = await readBilling(user.id)
      if (!row) throw new Error('Could not start checkout.')
    }

    const days = row.had_trial ? 0 : trialDays()
    const session = await s.checkout.sessions.create({
      mode: 'subscription',
      customer: row.stripe_customer_id,
      client_reference_id: user.id,
      line_items: [{ price: process.env.STRIPE_PRICE_ID!, quantity: 1 }],
      ...(days > 0 ? { subscription_data: { trial_period_days: days } } : {}),
      allow_promotion_codes: true,
      integration_identifier: TAG,
      success_url: `${base}/?checkout=success#/dashboard`,
      cancel_url: `${base}/?checkout=cancel#/dashboard`,
    })
    return json({ url: session.url })
  } catch (e) {
    console.error('billing', e)
    return json({ error: 'Stripe could not be reached. Try again in a minute.' }, 502)
  }
}
