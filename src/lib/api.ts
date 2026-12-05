import { supabase } from './supabase'

/** Call one of this app's server routes as the signed-in owner. */
export async function api<T>(path: string, init?: { method?: 'GET' | 'POST'; body?: unknown }): Promise<T> {
  const { data } = await supabase.auth.getSession()
  const res = await fetch(`/api/${path}`, {
    method: init?.method ?? 'GET',
    headers: { authorization: `Bearer ${data.session?.access_token ?? ''}`, ...(init?.body ? { 'content-type': 'application/json' } : {}) },
    body: init?.body ? JSON.stringify(init.body) : undefined,
  })
  const out = await res.json().catch(() => ({ error: 'The server sent an unreadable reply.' }))
  if (!res.ok) throw new Error(out.error ?? `Request failed (${res.status})`)
  return out as T
}
