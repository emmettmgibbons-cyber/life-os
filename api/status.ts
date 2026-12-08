import { adminDb, json, requireUser } from './_lib/auth.js'
import { billingReady } from './_lib/billing.js'

/** Which server keys are present. Reports yes/no only, never a value, and only to the app owner. */
export async function GET(request: Request) {
  const user = await requireUser(request)
  if (user instanceof Response) return user
  if (!user.isOwner) return json({ owner: false })
  return json({
    owner: true,
    anthropic: Boolean(process.env.ANTHROPIC_API_KEY),
    prices: Boolean(process.env.TWELVE_DATA_API_KEY),
    serverKey: Boolean(adminDb()),
    stripe: Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_ID),
    webhook: Boolean(process.env.STRIPE_WEBHOOK_SECRET),
    billing: billingReady(),
  })
}
