import { json, requireOwner } from './_lib/auth.js'
import { fetchDaily, fetchIntraday, fetchQuote, PriceError } from './_lib/twelve.js'
import type { Quote, Series } from '../src/lib/portfolio.js'

/**
 * Prices for everything the owner holds: a live quote, daily closes since the
 * first purchase (and at least the past year), and 5-minute bars for the latest session.
 *
 * The free plan allows 8 lookups a minute and 800 a day, so answers are cached
 * per symbol in price_cache and at most 8 stale items are refreshed per call.
 * When more remain, `pending` tells the browser to ask again in a minute.
 * If the service fails, the cached values are returned with `delayed: true`.
 */

const MIN = 60_000
const PER_CALL = 8
type Kind = 'quote' | 'daily' | 'intraday'
type Row = { symbol: string; kind: Kind; data: unknown; fetched_at: string }
type DailyData = { from: string; series: Series }
type Missing = { missing: true }

const back = (day: string, days: number) => {
  const d = new Date(`${day}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() - days)
  return d.toISOString().slice(0, 10)
}

export async function GET(request: Request) {
  const owner = await requireOwner(request)
  if (owner instanceof Response) return owner
  const configured = Boolean(process.env.TWELVE_DATA_API_KEY)

  const [h, c] = await Promise.all([owner.db.from('holdings').select('ticker,buy_date'), owner.db.from('price_cache').select('symbol,kind,data,fetched_at')])
  if (h.error || c.error) return json({ error: 'Could not read your holdings.' }, 500)

  const firstBuy = new Map<string, string>()
  for (const r of h.data as { ticker: string; buy_date: string }[]) {
    const cur = firstBuy.get(r.ticker)
    if (!cur || r.buy_date < cur) firstBuy.set(r.ticker, r.buy_date)
  }
  const symbols = [...firstBuy.keys()].sort()
  const cache = new Map<string, Row>()
  for (const r of c.data as Row[]) cache.set(`${r.kind}:${r.symbol}`, r)

  const now = Date.now()
  // A year of closes before today (52-week range, and a real line even for a
  // stock bought yesterday), reaching back further when bought earlier.
  const yearAgo = back(new Date(now).toISOString().slice(0, 10), 400)
  const historyFrom = (s: string) => {
    const b = back(firstBuy.get(s)!, 10)
    return b < yearAgo ? b : yearAgo
  }
  const age = (r: Row | undefined) => (r ? now - Date.parse(r.fetched_at) : Infinity)
  const isMissing = (r: Row | undefined) => Boolean(r && (r.data as Missing).missing)
  const anyOpen = symbols.some((s) => (cache.get(`quote:${s}`)?.data as Quote | undefined)?.open)
  // Spread the daily allowance: the more symbols, the slower each one refreshes.
  const quoteTtl = (anyOpen ? Math.max(5, Math.ceil(symbols.length * 1.5)) : 30) * MIN
  const intradayTtl = (anyOpen ? Math.max(15, symbols.length * 4) : 120) * MIN

  // What needs fetching, most important first.
  const jobs: { kind: Kind; symbol: string }[] = []
  const want = (kind: Kind, symbol: string, stale: boolean) => {
    const row = cache.get(`${kind}:${symbol}`)
    if (isMissing(row) ? age(row) > 24 * 60 * MIN : stale) jobs.push({ kind, symbol })
  }
  // Quotes saved before company names and ranges were added count as stale.
  for (const s of symbols) {
    const row = cache.get(`quote:${s}`)
    want('quote', s, age(row) > quoteTtl || Boolean(row && !isMissing(row) && !('name' in (row.data as object))))
  }
  for (const s of symbols) {
    const row = cache.get(`daily:${s}`)
    const covers = row && !isMissing(row) && (row.data as DailyData).from <= historyFrom(s)
    want('daily', s, !covers || age(row) > 12 * 60 * MIN)
  }
  for (const s of symbols) want('intraday', s, age(cache.get(`intraday:${s}`)) > intradayTtl)

  let delayed = false
  let reason: string | null = null
  if (!configured) {
    delayed = jobs.length > 0
    reason = 'key'
  } else if (jobs.length) {
    const results = await Promise.allSettled(
      jobs.slice(0, PER_CALL).map(async ({ kind, symbol }) => {
        try {
          const from = historyFrom(symbol)
          const data = kind === 'quote' ? await fetchQuote(symbol) : kind === 'daily' ? ({ from, series: await fetchDaily(symbol, from) } satisfies DailyData) : await fetchIntraday(symbol)
          return { symbol, kind, data, fetched_at: new Date().toISOString() } as Row
        } catch (e) {
          // An unknown ticker is remembered for a day so it stops using up lookups.
          if (e instanceof PriceError && e.kind === 'symbol') return { symbol, kind, data: { missing: true }, fetched_at: new Date().toISOString() } as Row
          throw e
        }
      }),
    )
    const fresh: Row[] = []
    for (const r of results) {
      if (r.status === 'fulfilled') fresh.push(r.value)
      else {
        delayed = true
        reason = r.reason instanceof PriceError ? r.reason.kind : 'other'
      }
    }
    if (fresh.length) {
      for (const r of fresh) cache.set(`${r.kind}:${r.symbol}`, r)
      await owner.db.from('price_cache').upsert(fresh.map((r) => ({ ...r, user_id: owner.id })))
    }
  }

  // Drop cache rows for symbols no longer held.
  const gone = [...new Set((c.data as Row[]).map((r) => r.symbol))].filter((s) => !firstBuy.has(s))
  if (gone.length) await owner.db.from('price_cache').delete().in('symbol', gone)

  const quotes: Record<string, Quote> = {}
  const daily: Record<string, Series> = {}
  const intraday: Record<string, Series> = {}
  const unknown: string[] = []
  let updatedAt: string | null = null
  for (const s of symbols) {
    const q = cache.get(`quote:${s}`)
    const d = cache.get(`daily:${s}`)
    const i = cache.get(`intraday:${s}`)
    if (isMissing(q)) unknown.push(s)
    else if (q) {
      quotes[s] = q.data as Quote
      if (!updatedAt || q.fetched_at < updatedAt) updatedAt = q.fetched_at
    }
    if (d && !isMissing(d)) daily[s] = (d.data as DailyData).series
    if (i && !isMissing(i)) intraday[s] = i.data as Series
  }

  return json({ quotes, daily, intraday, unknown, delayed, reason, pending: configured && jobs.length > PER_CALL, updatedAt, configured })
}
