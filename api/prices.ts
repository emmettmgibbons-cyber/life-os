import { adminDb, json, requireUser } from './_lib/auth.js'
import { getAccess } from './_lib/billing.js'
import { fetchDaily, fetchIntraday, fetchQuote, PriceError } from './_lib/twelve.js'
import type { Quote, Series } from '../src/lib/portfolio.js'

/**
 * Prices for everything the owner holds: a live quote, daily closes since the
 * first purchase (and at least the past year), and 5-minute bars for the latest session.
 *
 * The free plan allows 8 lookups a minute and 800 a day for the whole app, so
 * answers are cached per symbol in market_cache, shared by every user (a ticker
 * held by many people is looked up once), and at most 8 stale items are
 * refreshed per call. When more remain, `pending` tells the browser to ask again
 * in a minute. If the service fails, or a daily limit is reached, the cached
 * values are returned with `delayed: true`.
 *
 * Per-user limits keep one account from using up the shared allowance. They
 * are guesses sized for the free Twelve Data plan; raise them with a paid plan.
 */
export const LIMITS = {
  /** tickers one subscriber can track (the app owner has no limit) */
  tickers: Number(process.env.PRICE_MAX_TICKERS ?? 10),
  /** lookups one subscriber can cause per day (the app owner has no limit) */
  userDaily: Number(process.env.PRICE_USER_DAILY_LOOKUPS ?? 120),
  /** lookups for the whole app per day; kept under the plan's 800 */
  appDaily: Number(process.env.PRICE_APP_DAILY_LOOKUPS ?? 760),
}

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
  const owner = await requireUser(request)
  if (owner instanceof Response) return owner
  const admin = adminDb()
  if (!admin) return json({ error: 'Prices are not set up yet: SUPABASE_SECRET_KEY is missing on the server.' }, 503)
  const access = await getAccess(owner).catch(() => null)
  if (!access?.access) return json({ error: 'Start your subscription to see live prices.', paywall: true }, 402)
  const configured = Boolean(process.env.TWELVE_DATA_API_KEY)

  const h = await owner.db.from('holdings').select('ticker,buy_date')
  if (h.error) return json({ error: 'Could not read your holdings.' }, 500)

  const firstBuy = new Map<string, string>()
  for (const r of h.data as { ticker: string; buy_date: string }[]) {
    const cur = firstBuy.get(r.ticker)
    if (!cur || r.buy_date < cur) firstBuy.set(r.ticker, r.buy_date)
  }
  const allSymbols = [...firstBuy.keys()].sort()
  // Over the ticker limit, the first ones alphabetically get prices and the rest are listed as `capped`.
  const symbols = owner.isOwner ? allSymbols : allSymbols.slice(0, LIMITS.tickers)
  const capped = allSymbols.slice(symbols.length)

  const c = symbols.length ? await admin.from('market_cache').select('symbol,kind,data,fetched_at').in('symbol', symbols) : { data: [], error: null }
  if (c.error) return json({ error: 'Could not read saved prices.' }, 500)
  const cache = new Map<string, Row>()
  for (const r of c.data as Row[]) cache.set(`${r.kind}:${r.symbol}`, r)

  // How many lookups are left today, for this user and for the whole app.
  const today = new Date().toISOString().slice(0, 10)
  const used = await admin.from('price_lookups').select('user_id,count').eq('day', today)
  if (used.error) return json({ error: 'Could not read price usage.' }, 500)
  const rows = used.data as { user_id: string; count: number }[]
  const mine = rows.find((r) => r.user_id === owner.id)?.count ?? 0
  const appLeft = LIMITS.appDaily - rows.reduce((n, r) => n + r.count, 0)
  const left = Math.max(0, Math.min(PER_CALL, appLeft, owner.isOwner ? Infinity : LIMITS.userDaily - mine))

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
  } else if (jobs.length && !left) {
    delayed = true
    reason = 'limit'
  } else if (jobs.length) {
    const batch = jobs.slice(0, left)
    // Count the lookups before making them, so parallel requests cannot overshoot.
    await admin.from('price_lookups').upsert({ user_id: owner.id, day: today, count: mine + batch.length })
    const results = await Promise.allSettled(
      batch.map(async ({ kind, symbol }) => {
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
      await admin.from('market_cache').upsert(fresh)
    }
  }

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

  return json({ quotes, daily, intraday, unknown, delayed, reason, pending: configured && left > 0 && jobs.length > left, capped, updatedAt, configured })
}
