import type { Holding, Income } from './types'

/** [date or datetime, closing price], oldest first. */
export type Series = [string, number][]
export type Quote = {
  price: number
  prevClose: number
  at: string
  open: boolean
  /** Company name and price ranges; absent in quotes saved by older versions. */
  name?: string | null
  dayLow?: number | null
  dayHigh?: number | null
  yearLow?: number | null
  yearHigh?: number | null
}
export type Prices = {
  quotes: Record<string, Quote>
  daily: Record<string, Series>
  intraday: Record<string, Series>
}
export type Range = '1D' | '1W' | '1M' | '1Y' | 'All'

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

const shift = (day: string, days: number) => {
  const d = new Date(`${day}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() - days)
  return d.toISOString().slice(0, 10)
}

const firstBuy = (holdings: Holding[]) => holdings.reduce((d, h) => (h.buy_date < d ? h.buy_date : d), holdings[0].buy_date)

/** First day a range covers. "All" starts at the first purchase, but always shows at least a month. */
export function windowStart(range: Exclude<Range, '1D'>, holdings: Holding[], today: string): string {
  if (range === 'All') {
    const month = shift(today, 30)
    const first = holdings.length ? firstBuy(holdings) : today
    return first < month ? first : month
  }
  return shift(today, range === '1W' ? 7 : range === '1M' ? 30 : 365)
}

export type ChartPoint = { t: string; value: number; ghost?: boolean }
export type Chart = {
  points: ChartPoint[]
  /** Index of the purchase point, when a dimmer pre-purchase line leads up to it. */
  boughtAt: number | null
  /** 1D: what today's holdings were worth at the previous close. */
  baseline: number | null
  /** 1D: the trading day shown (YYYY-MM-DD). */
  session: string | null
  /** Set when part of the line is a stand-in for missing prices. */
  note: string | null
}

const lotValue = (h: Holding, p: Prices, d: string) => h.shares * (at(p.daily[h.ticker], d) ?? h.buy_price)
const liveValue = (hs: Holding[], p: Prices) => hs.reduce((n, h) => n + h.shares * (lastPrice(h.ticker, p) ?? h.buy_price), 0)

/**
 * Value over a range from real daily closes. Each lot counts from its buy date.
 * Days before the first purchase are drawn from the stock's own closes, as if
 * the first lots had been held (`ghost`), so a recent purchase still has a line.
 * Today's live value is the last point.
 */
export function chartSeries(range: Range, holdings: Holding[], p: Prices, today: string, liveStamp?: string): Chart {
  if (!holdings.length) return { points: [], boughtAt: null, baseline: null, session: null, note: null }
  if (range === '1D') return sessionChart(holdings, p, today, liveStamp)
  const start = windowStart(range, holdings, today)
  const first = firstBuy(holdings)
  const firstLots = holdings.filter((h) => h.buy_date === first)
  const days = new Set<string>()
  for (const h of holdings) {
    for (const [d] of p.daily[h.ticker] ?? []) if (d >= start && d < today) days.add(d)
    if (h.buy_date >= start && h.buy_date < today) days.add(h.buy_date)
  }
  const points: ChartPoint[] = []
  for (const d of [...days].sort()) {
    if (d >= first) {
      points.push({ t: d, value: holdings.reduce((n, h) => (h.buy_date <= d ? n + lotValue(h, p, d) : n), 0) })
      continue
    }
    const closes = firstLots.map((h) => at(p.daily[h.ticker], d))
    if (closes.every((c) => c !== null)) points.push({ t: d, value: firstLots.reduce((n, h, i) => n + h.shares * closes[i]!, 0), ghost: true })
  }
  points.push({
    t: today,
    value: liveValue(
      holdings.filter((h) => h.buy_date <= today),
      p,
    ),
  })
  // With no closes known yet, the line is held flat at what is known.
  if (points.length < 2) points.unshift({ t: start, value: points[0].value })
  const note = holdings.some((h) => p.daily[h.ticker]?.length) ? null : 'Price history is not available yet.'
  const owned = points.findIndex((x) => !x.ghost)
  return { points, boughtAt: owned > 0 ? owned : null, baseline: null, session: null, note }
}

/** The close before `day`: the quote's previous close when it is for that day, else the daily series. */
function closeBefore(h: Holding, p: Prices, day: string): number {
  const q = p.quotes[h.ticker]
  if (q && quoteDay(q) === day) return q.prevClose
  return at(p.daily[h.ticker], shift(day, 1)) ?? h.buy_price
}

/**
 * The latest trading session from 5-minute bars, for everything held now. When
 * the market is closed this is the last session, not a flat line. A stock with
 * no bar yet counts at its previous close.
 */
function sessionChart(holdings: Holding[], p: Prices, today: string, liveStamp?: string): Chart {
  let day = ''
  for (const h of holdings) {
    const a = last(p.intraday[h.ticker])?.[0].slice(0, 10)
    const b = quoteDay(p.quotes[h.ticker])
    if (a && a > day) day = a
    if (b && b > day) day = b
  }
  if (!day) day = holdings.reduce((d, h) => ((last(p.daily[h.ticker])?.[0] ?? '') > d ? last(p.daily[h.ticker])![0] : d), '') || today
  const baseline = holdings.reduce((n, h) => n + h.shares * closeBefore(h, p, day), 0)
  const live = liveValue(holdings, p)
  const times = new Set<string>()
  for (const h of holdings) for (const [t] of p.intraday[h.ticker] ?? []) if (t.slice(0, 10) === day) times.add(t)
  if (!times.size) {
    return {
      points: [
        { t: `${day} 09:30:00`, value: baseline },
        { t: liveStamp && liveStamp.slice(0, 10) === day && liveStamp < `${day} 16:00:00` ? liveStamp : `${day} 16:00:00`, value: live },
      ],
      boughtAt: null,
      baseline,
      session: day,
      note: 'Minute-by-minute prices are not available, so this joins the previous close to the latest price.',
    }
  }
  const points: ChartPoint[] = [...times].sort().map((t) => ({
    t,
    value: holdings.reduce((n, h) => n + h.shares * (at(p.intraday[h.ticker], t) ?? closeBefore(h, p, day)), 0),
  }))
  const open = holdings.some((h) => p.quotes[h.ticker]?.open && quoteDay(p.quotes[h.ticker]) === day)
  if (open && liveStamp && liveStamp > points[points.length - 1].t && liveStamp.slice(0, 10) === day) points.push({ t: liveStamp, value: live })
  return { points, boughtAt: null, baseline, session: day, note: null }
}

/** Change in value over a range, leaving out money added by purchases inside it. */
export function rangeChange(range: Range, holdings: Holding[], p: Prices, today: string): { change: number; pct: number | null } {
  let change = 0
  let base = 0
  const start = range === '1D' ? '' : windowStart(range, holdings, today)
  for (const h of holdings) {
    if (h.buy_date > today) continue
    if (range === '1D') {
      const q = p.quotes[h.ticker]
      if (!q || h.buy_date > quoteDay(q)!) continue
      const from = h.buy_date === quoteDay(q) ? h.buy_price : q.prevClose
      change += h.shares * (q.price - from)
      base += h.shares * from
      continue
    }
    const from = range !== 'All' && h.buy_date < start ? (at(p.daily[h.ticker], start) ?? h.buy_price) : h.buy_price
    change += h.shares * ((lastPrice(h.ticker, p) ?? h.buy_price) - from)
    base += h.shares * from
  }
  return { change, pct: base > 0 ? change / base : null }
}

/** Last `days` of daily closes plus the latest price, for a row sparkline. */
export function sparkline(ticker: string, p: Prices, today: string, days = 30): number[] {
  const from = shift(today, days)
  const out = (p.daily[ticker] ?? []).filter(([d]) => d >= from && d < today).map(([, v]) => v)
  const now = p.quotes[ticker]?.price
  if (now !== undefined) out.push(now)
  return out.length > 1 ? out : []
}

const span = (vals: number[]) => (vals.length ? { low: Math.min(...vals), high: Math.max(...vals) } : null)

/** Today's low and high: from the quote, else from the session's bars. */
export function dayRange(ticker: string, p: Prices): { low: number; high: number } | null {
  const q = p.quotes[ticker]
  if (q?.dayLow != null && q?.dayHigh != null) return { low: q.dayLow, high: q.dayHigh }
  const bars = p.intraday[ticker] ?? []
  const day = last(bars)?.[0].slice(0, 10)
  return span(bars.filter(([t]) => t.slice(0, 10) === day).map(([, v]) => v))
}

/** 52-week low and high: from the quote, else from a year of closes. */
export function yearRange(ticker: string, p: Prices, today: string): { low: number; high: number } | null {
  const q = p.quotes[ticker]
  if (q?.yearLow != null && q?.yearHigh != null) return { low: q.yearLow, high: q.yearHigh }
  const from = shift(today, 365)
  const vals = (p.daily[ticker] ?? []).filter(([d]) => d >= from).map(([, v]) => v)
  if (q) vals.push(q.price)
  return span(vals)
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

export type SalesSummary = {
  /** Sales this calendar month. */
  count: number
  /** Sales last calendar month, for comparison. */
  lastCount: number
  /** Average sale this month, or null with no sales. */
  average: number | null
  /** Biggest single sale this month, or null with no sales. */
  biggest: number | null
  /** Sales ever. */
  allTime: number
}

/** Income marked as a sale: how many this month, the average and the biggest. */
export function salesSummary(income: Income[], today: string): SalesSummary {
  const now = today.slice(0, 7)
  const d = new Date(`${now}-01T00:00:00Z`)
  d.setUTCMonth(d.getUTCMonth() - 1)
  const prev = d.toISOString().slice(0, 7)
  const sales = income.filter((i) => i.kind === 'sale')
  const month = sales.filter((i) => i.date.slice(0, 7) === now).map((i) => i.amount)
  return {
    count: month.length,
    lastCount: sales.filter((i) => i.date.slice(0, 7) === prev).length,
    average: month.length ? month.reduce((n, v) => n + v, 0) / month.length : null,
    biggest: month.length ? Math.max(...month) : null,
    allTime: sales.length,
  }
}
