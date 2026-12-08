import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { api } from './api'

export type Billing = {
  access: boolean
  /** 'owner', 'none', or Stripe's subscription status (trialing, active, past_due, canceled, …) */
  plan: string
  /** the app owner (OWNER_EMAIL): never pays, and the only account with the Code page and AI coach */
  owner: boolean
  /** subscriptions can be bought */
  open: boolean
  price: string | null
  trialDays: number
  trialEnd: string | null
  periodEnd: string | null
  cancelAtPeriodEnd: boolean
  hasCustomer: boolean
}

type Ctx = {
  billing: Billing | null
  error: string | null
  refresh: () => Promise<Billing | null>
  /** send the browser to Stripe Checkout or the Customer Portal */
  go: (action: 'checkout' | 'portal') => Promise<string | null>
}

const C = createContext<Ctx | null>(null)

export function BillingProvider({ children }: { children: ReactNode }) {
  const [billing, setBilling] = useState<Billing | null>(null)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    try {
      const b = await api<Billing>('billing')
      setBilling(b)
      setError(null)
      return b
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not check your subscription.')
      return null
    }
  }, [])

  useEffect(() => {
    const returning = new URLSearchParams(window.location.search).get('checkout')
    if (returning) window.history.replaceState(null, '', window.location.pathname + window.location.hash)
    let stop = false
    ;(async () => {
      let b = await refresh()
      // Back from Checkout: Stripe tells the server a moment later, so check again for up to ~30 seconds.
      for (let i = 0; returning === 'success' && !stop && b && !b.access && i < 15; i++) {
        await new Promise((r) => setTimeout(r, 2000))
        b = await refresh()
      }
    })()
    return () => {
      stop = true
    }
  }, [refresh])

  const go = useCallback(async (action: 'checkout' | 'portal') => {
    try {
      const { url } = await api<{ url: string }>('billing', { method: 'POST', body: { action } })
      window.location.assign(url)
      return null
    } catch (e) {
      return e instanceof Error ? e.message : 'Stripe could not be reached.'
    }
  }, [])

  return <C.Provider value={{ billing, error, refresh, go }}>{children}</C.Provider>
}

export function useBilling() {
  const v = useContext(C)
  if (!v) throw new Error('useBilling outside BillingProvider')
  return v
}

export const fmtDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }) : '')
