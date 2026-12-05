import { createClient, type SupabaseClient } from '@supabase/supabase-js'

export type Owner = { id: string; email: string; db: SupabaseClient }

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } })

/**
 * Every server route starts here. The caller must send their Supabase session
 * token; we check it with Supabase, and (when OWNER_EMAIL is set) that it belongs
 * to the owner. The returned client acts as that user, so row level security applies.
 */
export async function requireOwner(request: Request): Promise<Owner | Response> {
  const e = process.env
  const url = e.VITE_SUPABASE_URL || e.NEXT_PUBLIC_SUPABASE_URL || e.SUPABASE_URL
  const key = e.VITE_SUPABASE_PUBLISHABLE_KEY || e.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || e.SUPABASE_PUBLISHABLE_KEY || e.VITE_SUPABASE_ANON_KEY || e.SUPABASE_ANON_KEY
  if (!url || !key) return json({ error: 'Storage is not configured on the server.' }, 500)
  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) return json({ error: 'Sign in first.' }, 401)
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${token}` } } })
  const { data, error } = await db.auth.getUser(token)
  if (error || !data.user?.email) return json({ error: 'Your session has expired. Sign in again.' }, 401)
  const owner = process.env.OWNER_EMAIL?.trim().toLowerCase()
  if (owner && data.user.email.toLowerCase() !== owner) return json({ error: 'This account is not allowed.' }, 403)
  return { id: data.user.id, email: data.user.email, db }
}
