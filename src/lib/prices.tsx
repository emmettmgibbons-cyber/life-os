import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { api } from './api'
import { useData } from './data'
import type { Prices } from './portfolio'

export type PriceState = Prices & {
  /** Tickers the price service does not recognise. */
  unknown: string[]
  /** held, but over the plan's ticker limit, so not priced */
  capped: string[]
  /** True when the values shown may be older than they should be. */
  delayed: boolean
  /** When the oldest quote on screen was fetched. */
  updatedAt: string | null
  /** False until the first answer (or the saved copy) is in. */
  ready: boolean
}

type Reply = Prices & { unknown: string[]; capped?: string[]; delayed: boolean; pending: boolean; updatedAt: string | null }

const KEY = 'life-os:prices:v1'
const EMPTY: PriceState = { quotes: {}, daily: {}, intraday: {}, unknown: [], capped: [], delayed: false, updatedAt: null, ready: false }
const Ctx = createContext<PriceState>(EMPTY)

function saved(): PriceState | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? { ...EMPTY, ...JSON.parse(raw), ready: true } : null
  } catch {
    return null
  }
}

/** Loads prices from the server, keeps the last good copy, and refreshes quietly. */
export function PriceProvider({ children }: { children: ReactNode }) {
  const { holdings, ready: dataReady } = useData()
  const [state, setState] = useState<PriceState>(() => saved() ?? EMPTY)
  // Refetch when the set of lots changes, not on every render.
  const signature = useMemo(() => holdings.map((h) => `${h.ticker}:${h.buy_date}`).sort().join(','), [holdings])
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => {
    if (!dataReady) return
    if (!signature) {
      setState({ ...EMPTY, ready: true })
      return
    }
    let alive = true
    const load = async () => {
      window.clearTimeout(timer.current)
      let next = 5 * 60_000
      try {
        const r = await api<Reply>('prices')
        if (!alive) return
        const s: PriceState = { quotes: r.quotes, daily: r.daily, intraday: r.intraday, unknown: r.unknown, capped: r.capped ?? [], delayed: r.delayed, updatedAt: r.updatedAt, ready: true }
        setState(s)
        try {
          localStorage.setItem(KEY, JSON.stringify(s))
        } catch {
          /* storage full: the live copy is still on screen */
        }
        if (r.pending || r.delayed) next = 65_000
      } catch {
        if (!alive) return
        // Keep whatever we last had and say it may be old.
        setState((s) => ({ ...s, delayed: true, ready: true }))
        next = 65_000
      }
      if (alive && !document.hidden) timer.current = window.setTimeout(load, next)
    }
    load()
    const onVisible = () => !document.hidden && load()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      alive = false
      window.clearTimeout(timer.current)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [signature, dataReady])

  return <Ctx.Provider value={state}>{children}</Ctx.Provider>
}

export const usePrices = () => useContext(Ctx)
