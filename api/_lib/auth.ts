import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/** A signed-in user. `db` acts as that user, so row level security applies. */
export type Owner = { id: string; email: string; db: SupabaseClient; isOwner: boolean }

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } })

export const supabaseUrl = () => {
  const e = process.env
  return e.VITE_SUPABASE_URL || e.NEXT_PUBLIC_SUPABASE_URL || e.SUPABASE_URL
}

/** The app owner's email (OWNER_EMAIL). That account never needs a subscription and is the only one that can use the AI coach. */
export const ownerEmail = () => process.env.OWNER_EMAIL?.trim().toLowerCase() || null

/**
 * Every server route starts here. The caller must send their Supabase session
 * token; we check it with Supabase. Any signed-in user gets through: what they
 * may use is decided by their plan (see billing.ts) and, for the AI coach, by
 * requireAppOwner below.
 */
export async function requireUser(request: Request): Promise<Owner | Response> {
  const e = process.env
  const url = supabaseUrl()
  const key = e.VITE_SUPABASE_PUBLISHABLE_KEY || e.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || e.SUPABASE_PUBLISHABLE_KEY || e.VITE_SUPABASE_ANON_KEY || e.SUPABASE_ANON_KEY
  if (!url || !key) return json({ error: 'Storage is not configured on the server.' }, 500)
  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) return json({ error: 'Sign in first.' }, 401)
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${token}` } } })
  const { data, error } = await db.auth.getUser(token)
  if (error || !data.user?.email) return json({ error: 'Your session has expired. Sign in again.' }, 401)
  const owner = ownerEmail()
  return { id: data.user.id, email: data.user.email, db, isOwner: Boolean(owner && data.user.email.toLowerCase() === owner) }
}

/** The AI coach is not part of the subscription: only the app owner (OWNER_EMAIL) can use it, so subscribers never run up AI costs. */
export async function requireAppOwner(request: Request): Promise<Owner | Response> {
  const user = await requireUser(request)
  if (user instanceof Response) return user
  if (!user.isOwner) return json({ error: 'The AI coach is not available on this account.' }, 403)
  return user
}

/** Server-only client that bypasses row level security. Used for billing, the shared price cache and usage counters. */
let admin: SupabaseClient | null = null
export function adminDb(): SupabaseClient | null {
  const url = supabaseUrl()
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return null
  admin ??= createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
  return admin
}
