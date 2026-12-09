import { configured, supabase } from './supabase'

/**
 * First-party analytics: a few named events written to our own Supabase
 * `analytics_events` table. No third-party script, no cookies. A visitor is
 * an anonymous random id kept in this browser's local storage.
 *
 * signup, checkout_started and paid are reserved for when accounts and
 * payments exist; send them with the same visitor id so the funnel joins up.
 */
export type EventName = 'landing_view' | 'cta_click' | 'waitlist_join' | 'signup' | 'checkout_started' | 'paid'

const VISITOR_KEY = 'life-os:visitor:v1'
const SOURCE_KEY = 'life-os:source:v1'

export type Source = { utm_source: string | null; utm_medium: string | null; utm_campaign: string | null; referrer: string | null }

const cut = (s: string | null | undefined, n: number) => (s ? s.slice(0, n) : null)

export function visitorId(): string {
  try {
    let id = localStorage.getItem(VISITOR_KEY)
    if (!id) {
      id = crypto.randomUUID()
      localStorage.setItem(VISITOR_KEY, id)
    }
    return id
  } catch {
    return 'no-storage-visitor'
  }
}

/** Where this visitor first came from (first touch wins, kept in this browser). */
export function source(): Source {
  try {
    const saved = localStorage.getItem(SOURCE_KEY)
    if (saved) return JSON.parse(saved) as Source
  } catch {
    /* fall through and read it fresh */
  }
  const q = new URLSearchParams(window.location.search)
  const ref = document.referrer && !document.referrer.startsWith(window.location.origin) ? document.referrer : null
  const s: Source = {
    utm_source: cut(q.get('utm_source'), 100),
    utm_medium: cut(q.get('utm_medium'), 100),
    utm_campaign: cut(q.get('utm_campaign'), 100),
    referrer: cut(ref, 300),
  }
  try {
    localStorage.setItem(SOURCE_KEY, JSON.stringify(s))
  } catch {
    /* private mode: just don't remember it */
  }
  return s
}

/** Browsers that send Do Not Track or Global Privacy Control get no events. */
function optedOut(): boolean {
  const n = navigator as Navigator & { globalPrivacyControl?: boolean }
  return n.doNotTrack === '1' || n.globalPrivacyControl === true
}

/** Fire and forget. Never throws, never blocks the page. */
export function track(name: EventName, props: Record<string, string | number | boolean> = {}): void {
  if (!configured || optedOut()) return
  void supabase
    .from('analytics_events')
    .insert({ name, visitor_id: visitorId(), props, path: cut(window.location.pathname + window.location.hash, 200), ...source() })
    .then(({ error }) => {
      if (error && import.meta.env.DEV) console.warn('track', name, error.message)
    })
}

export type JoinResult = 'joined' | 'already' | 'error'

export async function joinWaitlist(input: { email: string; builds?: string; would_pay?: string }): Promise<JoinResult> {
  if (!configured) return 'error'
  const { error } = await supabase.from('waitlist').insert({
    email: input.email.trim().slice(0, 254),
    builds: cut(input.builds, 60),
    would_pay: cut(input.would_pay, 30),
    visitor_id: visitorId(),
    ...source(),
  })
  if (!error) return 'joined'
  // 23505: unique violation, this email is already on the list
  return error.code === '23505' ? 'already' : 'error'
}
