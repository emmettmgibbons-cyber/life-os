/** Twelve Data client. The key is sent in a header and never leaves the server. */
import type { Quote, Series } from '../../src/lib/portfolio.js'

const BASE = 'https://api.twelvedata.com'

export class PriceError extends Error {
  /** 'limit' = out of free credits for now, 'symbol' = unknown ticker, 'key' = bad or missing key. */
  constructor(public kind: 'limit' | 'symbol' | 'key' | 'other', message: string) {
    super(message)
  }
}

async function call(path: string, params: Record<string, string>): Promise<Record<string, unknown>> {
  const key = process.env.TWELVE_DATA_API_KEY
  if (!key) throw new PriceError('key', 'TWELVE_DATA_API_KEY is not set.')
  let res: Response
  try {
    res = await fetch(`${BASE}/${path}?${new URLSearchParams(params)}`, { headers: { Authorization: `apikey ${key}` }, signal: AbortSignal.timeout(8000) })
  } catch {
    throw new PriceError('other', 'The price service did not answer.')
  }
  const body = (await res.json().catch(() => null)) as Record<string, unknown> | null
  const code = Number(body?.code ?? res.status)
  if (!body || body.status === 'error' || !res.ok) {
    const kind = code === 429 ? 'limit' : code === 401 || code === 403 ? 'key' : code === 400 || code === 404 ? 'symbol' : 'other'
    throw new PriceError(kind, String(body?.message ?? `Price service error ${code}`))
  }
  return body
}

const num = (v: unknown) => {
  const n = typeof v === 'number' ? v : parseFloat(String(v))
  return Number.isFinite(n) ? n : null
}

export async function fetchQuote(symbol: string): Promise<Quote> {
  const q = await call('quote', { symbol })
  const price = num(q.close)
  if (price === null) throw new PriceError('other', 'Quote had no price.')
  const stamp = num(q.last_quote_at) ?? num(q.timestamp)
  const year = q.fifty_two_week as Record<string, unknown> | undefined
  return {
    price,
    prevClose: num(q.previous_close) ?? price,
    // session date in the exchange's calendar; used to tell "today" from "yesterday"
    at: typeof q.datetime === 'string' ? q.datetime : new Date((stamp ?? Date.now() / 1000) * 1000).toISOString().slice(0, 10),
    open: q.is_market_open === true || q.is_market_open === 'true',
    name: typeof q.name === 'string' && q.name ? q.name : null,
    dayLow: num(q.low),
    dayHigh: num(q.high),
    yearLow: num(year?.low),
    yearHigh: num(year?.high),
  }
}

async function series(symbol: string, params: Record<string, string>): Promise<Series> {
  const body = await call('time_series', { symbol, ...params })
  const values = Array.isArray(body.values) ? (body.values as Record<string, unknown>[]) : []
  const out: Series = []
  for (const v of values) {
    const close = num(v.close)
    if (typeof v.datetime === 'string' && close !== null) out.push([v.datetime, close])
  }
  return out.sort((a, b) => (a[0] < b[0] ? -1 : 1))
}

/** Daily closes from `from` (YYYY-MM-DD) to now. */
export const fetchDaily = (symbol: string, from: string) => series(symbol, { interval: '1day', start_date: from, outputsize: '5000' })

/** 5-minute bars covering the latest session. */
export const fetchIntraday = (symbol: string) => series(symbol, { interval: '5min', outputsize: '90' })
