import { useEffect, useState } from 'react'
import type { Measure } from './sales'
import { supabase } from './supabase'

export type Review = { ask: string | null; headline: string | null; they_said: string | null; you_said: string | null; say_this: string | null; keep: string | null; measure: Measure }

let known: Promise<boolean> | null = null
/** Whether the server has a coach at all. Nothing about it shows when it doesn't. */
const isOn = () =>
  (known ??= fetch('/api/coach')
    .then((r) => (r.ok && r.headers.get('content-type')?.includes('json') ? r.json() : { on: false }))
    .then((b: { on?: boolean }) => b.on === true)
    .catch(() => {
      known = null
      return false
    }))
export function useCoachOn() {
  const [on, setOn] = useState(false)
  useEffect(() => {
    let here = true
    void isOn().then((v) => here && setOn(v))
    return () => void (here = false)
  }, [])
  return on
}

/** Null when it is slow, off or out of credit. The app's own check is already on screen. */
export async function askCoach(moment: 'check_answer', brief: string, text: string): Promise<{ said: string } | null>
export async function askCoach(moment: 'review', brief: string, text: string): Promise<{ review: Review } | null>
export async function askCoach(moment: string, brief: string, text: string) {
  try {
    const { data } = await supabase.auth.getSession()
    const r = await fetch('/api/coach', { method: 'POST', signal: AbortSignal.timeout(50_000), headers: { 'content-type': 'application/json', authorization: `Bearer ${data.session?.access_token}` }, body: JSON.stringify({ moment, brief, text }) })
    return r.ok ? await r.json() : null
  } catch {
    return null
  }
}
