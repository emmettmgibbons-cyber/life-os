import { json, requireOwner } from './_lib/auth.js'

/** Which server keys are present. Reports yes/no only, never a value. */
export async function GET(request: Request) {
  const owner = await requireOwner(request)
  if (owner instanceof Response) return owner
  return json({
    anthropic: Boolean(process.env.ANTHROPIC_API_KEY),
    prices: Boolean(process.env.TWELVE_DATA_API_KEY),
    ownerLock: Boolean(process.env.OWNER_EMAIL),
  })
}
