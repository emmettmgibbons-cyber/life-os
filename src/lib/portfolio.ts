import type { Holding, Income } from './types'

/** [date or datetime, closing price], oldest first. */
export type Series = [string, number][]
export type Quote = { price: number; prevClose: number; at: string; open: boolean }
export type Prices = {
  quotes: Record<string, Quote>
  daily: Record<string, Series>
  intraday: Record<string, Series>
}
export type Range = '1D' | '1W' | '1M' | '1Y' | 'All'
export type Point = { t: string; value: number }

export type Position = {
  ticker: string
  shares: number
  cost: number
  price: number
  value: number
  gain: number
  gainPct: number | null
  dayChange: number
  /** False when no market price is known yet and the buy price stands in. */
  priced: boolean
}

export type Summary = {
  value: number
  cost: number
  gain: number
  gainPct: number | null
  dayChange: number
  dayChangePct: number | null
}

const last = (s: Series | undefined) => (s && s.length ? s[s.length - 1] : undefined)

/** Best known price for a symbol: live quote, else latest daily close. */
export function lastPrice(ticker: string, p: Prices): number | null {
  return p.quotes[ticker]?.price ?? last(p.daily[ticker])?.[1] ?? null
}

/** The session date of the latest quote for a symbol (YYYY-MM-DD). */
const quoteDay = (q: Quote | undefined) => q?.at.slice(0, 10)

/**
 * One lot's change over the current session. A lot bought during the session
 * has only moved from its buy price, not from yesterday's close.
 */
function lotDayChange(h: Holding, p: Prices): number {
  const q = p.quotes[h.ticker]
  if (!q) return 0
  const day = quoteDay(q)!
  if (h.buy_date > day) return 0
  const from = h.buy_date === day ? h.buy_price : q.prevClose
  return h.shares * (q.price - from)
}

/** Holdings grouped per stock, largest value first. */
export function positions(holdings: Holding[], p: Prices): Position[] {
  const by = new Map<string, Position>()
  for (const h of holdings) {
    const known = lastPrice(h.ticker, p)
    const price = known ?? h.buy_price
    const pos = by.get(h.ticker) ?? { ticker: h.ticker, shares: 0, cost: 0, price, value: 0, gain: 0, gainPct: null, dayChange: 0, priced: known !== null }
    pos.shares += h.shares
    pos.cost += h.shares * h.buy_price
    pos.value += h.shares * price
    pos.dayChange += lotDayChange(h, p)
    by.set(h.ticker, pos)
  }
  for (const pos of by.values()) {
    pos.gain = pos.value - pos.cost
    pos.gainPct = pos.cost > 0 ? pos.gain / pos.cost : null
  }
  return [...by.values()].sort((a, b) => b.value - a.value)
}

export function summarize(pos: Position[]): Summary {
  const value = pos.reduce((n, x) => n + x.value, 0)
  const cost = pos.reduce((n, x) => n + x.cost, 0)
  const dayChange = pos.reduce((n, x) => n + x.dayChange, 0)
  const start = value - dayChange
  return {
    value,
    cost,
    gain: value - cost,
    gainPct: cost > 0 ? (value - cost) / cost : null,
    dayChange,
    dayChangePct: start > 0 ? dayChange / start : null,
  }
}

/** Latest value at or before `t` in an ascending series, by binary search. */
function at(s: Series | undefined, t: string): number | null {
  if (!s || !s.length || s[0][0] > t) return null
  let lo = 0
  let hi = s.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (s[mid][0] <= t) lo = mid
    else hi = mid - 1
  }
  return s[lo][1]
}

/**
 * Portfolio value on every trading day since the first purchase. Each lot counts
 * from its buy date, priced at that day's close (carried forward over gaps; the
 * buy price stands in until the first close is known). Today's live value is the
 * final point.
 */
export function dailyHistory(holdings: Holding[], p: Prices, today: string): Point[] {
  if (!holdings.length) return []
  const first = holdings.reduce((d, h) => (h.buy_date < d ? h.buy_date : d), holdings[0].buy_date)
  const days = new Set<string>()
  for (const h of holdings) {
    days.add(h.buy_date)
    for (const [d] of p.daily[h.ticker] ?? []) if (d >= first && d < today) days.add(d)
  }
  days.delete(today)
  const out: Point[] = [...days]
    .filter((d) => d <= today)
    .sort()
    .map((d) => ({
      t: d,
      value: holdings.reduce((n, h) => (h.buy_date <= d ? n + h.shares * (at(p.daily[h.ticker], d) ?? h.buy_price) : n), 0),
    }))
  const live = holdings.reduce((n, h) => (h.buy_date <= today ? n + h.shares * (lastPrice(h.ticker, p) ?? h.buy_price) : n), 0)
  out.push({ t: today, value: live })
  return out
}

/** Portfolio value through the latest trading session, from 5-minute bars. */
export function intradayHistory(holdings: Holding[], p: Prices): Point[] {
  let day = ''
  for (const h of holdings) {
    const d = last(p.intraday[h.ticker])?.[0].slice(0, 10)
    if (d && d > day) day = d
  }
  if (!day) return []
  const times = new Set<string>()
  for (const h of holdings) for (const [t] of p.intraday[h.ticker] ?? []) if (t.slice(0, 10) === day) times.add(t)
  const lots = holdings.filter((h) => h.buy_date <= day)
  return [...times].sort().map((t) => ({
    t,
    value: lots.reduce((n, h) => n + h.shares * (at(p.intraday[h.ticker], t) ?? at(p.daily[h.ticker], day) ?? p.quotes[h.ticker]?.prevClose ?? h.buy_price), 0),
  }))
}

const shift = (day: string, days: number) => {
  const d = new Date(`${day}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() - days)
  return d.toISOString().slice(0, 10)
}

export function historyFor(range: Range, holdings: Holding[], p: Prices, today: string): Point[] {
  if (range === '1D') return intradayHistory(holdings, p)
  const all = dailyHistory(holdings, p, today)
  if (range === 'All') return all
  const from = shift(today, range === '1W' ? 7 : range === '1M' ? 30 : 365)
  return all.filter((x) => x.t >= from)
}

export type IncomeSummary = {
  month: number
  allTime: number
  monthSales: number
  monthOther: number
  /** The last `months` calendar months, oldest first. */
  byMonth: { month: string; sale: number; other: number; total: number }[]
}

export function incomeSummary(income: Income[], today: string, months = 12): IncomeSummary {
  const now = today.slice(0, 7)
  const keys: string[] = []
  const d = new Date(`${now}-01T00:00:00Z`)
  for (let i = 0; i < months; i++) {
    keys.unshift(d.toISOString().slice(0, 7))
    d.setUTCMonth(d.getUTCMonth() - 1)
  }
  const by = new Map(keys.map((k) => [k, { month: k, sale: 0, other: 0, total: 0 }]))
  let allTime = 0
  for (const i of income) {
    allTime += i.amount
    const m = by.get(i.date.slice(0, 7))
    if (m) {
      m[i.kind] += i.amount
      m.total += i.amount
    }
  }
  const cur = by.get(now)!
  return { month: cur.total, allTime, monthSales: cur.sale, monthOther: cur.other, byMonth: [...by.values()] }
}
