import Stripe from 'stripe'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const synced: string[] = []
vi.mock('../_lib/billing.js', () => ({
  stripe: () => new Stripe('sk_test_x'),
  syncSubscription: async (id: string) => void synced.push(id),
}))

import { POST } from '../stripe-webhook'

const SECRET = 'whsec_test'
const send = (event: object, secret = SECRET) => {
  const payload = JSON.stringify(event)
  const header = Stripe.webhooks.generateTestHeaderString({ payload, secret })
  return POST(new Request('http://x/api/stripe-webhook', { method: 'POST', headers: { 'stripe-signature': header }, body: payload }))
}

beforeEach(() => {
  synced.length = 0
  process.env.STRIPE_WEBHOOK_SECRET = SECRET
})

describe('POST /api/stripe-webhook', () => {
  it('rejects an event with a bad signature', async () => {
    const res = await send({ id: 'evt_1', type: 'customer.subscription.updated', data: { object: { id: 'sub_1' } } }, 'whsec_wrong')
    expect(res.status).toBe(400)
    expect(synced).toEqual([])
  })

  it('syncs the subscription on lifecycle events', async () => {
    expect((await send({ id: 'evt_1', object: 'event', type: 'customer.subscription.updated', data: { object: { id: 'sub_1' } } })).status).toBe(200)
    await send({ id: 'evt_2', object: 'event', type: 'checkout.session.completed', data: { object: { id: 'cs_1', subscription: 'sub_2' } } })
    await send({ id: 'evt_3', object: 'event', type: 'invoice.payment_failed', data: { object: { id: 'in_1', parent: { subscription_details: { subscription: 'sub_3' } } } } })
    expect(synced).toEqual(['sub_1', 'sub_2', 'sub_3'])
  })
})
