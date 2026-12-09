import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type Row = { symbol: string; kind: string; data: unknown; fetched_at: string }
const state = { holdings: [] as { ticker: string; buy_date: string }[], cache: [] as Row[], lookups: [] as { user_id: string; day: string; count: number }[], access: true, isOwner: false }

// Minimal stand-ins for the user's database client (holdings) and the server client (shared cache, lookup counts).
const db = {
  from: () => ({ select: async () => ({ data: state.holdings, error: null }) }),
}
const admin = {
  from: (table: string) => ({
    select: () =>
      table === 'market_cache'
        ? { in: async (_: string, symbols: string[]) => ({ data: state.cache.filter((r) => symbols.includes(r.symbol)), error: null }) }
        : { eq: async (_: string, day: string) => ({ data: state.lookups.filter((r) => r.day === day), error: null }) },
    upsert: async (rows: Row[] | { user_id: string; day: string; count: number }) => {
      if (table === 'price_lookups') {
        const r = rows as { user_id: string; day: string; count: number }
        state.lookups = [...state.lookups.filter((x) => !(x.user_id === r.user_id && x.day === r.day)), r]
        return { error: null }
      }
      for (const r of rows as Row[]) {
        state.cache = state.cache.filter((x) => !(x.symbol === r.symbol && x.kind === r.kind))
        state.cache.push({ symbol: r.symbol, kind: r.kind, data: r.data, fetched_at: r.fetched_at })
      }
      return { error: null }
    },
  }),
}
vi.mock('../_lib/auth.js', () => ({
  json: (body: unknown, status = 200) => new Response(JSON.stringify(body), { status }),
  requireUser: async () => ({ id: 'u1', email: 'o@example.com', db, isOwner: state.isOwner }),
  adminDb: () => admin,
}))
vi.mock('../_lib/billing.js', () => ({ getAccess: async () => ({ access: state.access }) }))

import { GET } from '../prices'

const calls: string[] = []
const starts: string[] = []
let fail: null | { code: number; message: string } = null
const fetchStub = vi.fn(async (url: string | URL, init?: RequestInit) => {
  const u = new URL(String(url))
  calls.push(`${u.pathname}:${u.searchParams.get('symbol')}:${u.searchParams.get('interval') ?? ''}`)
  if (u.searchParams.get('start_date')) starts.push(u.searchParams.get('start_date')!)
  expect((init?.headers as Record<string, string>).Authorization).toBe('apikey test-key')
  expect(u.search).not.toContain('test-key')
  const sym = u.searchParams.get('symbol')
  if (fail) return new Response(JSON.stringify({ ...fail, status: 'error' }), { status: 200 })
  if (sym === 'NOPE') return new Response(JSON.stringify({ code: 404, message: 'symbol not found', status: 'error' }), { status: 200 })
  if (u.pathname === '/quote') return new Response(JSON.stringify({ symbol: sym, name: 'Aaa Inc', datetime: '2026-03-06', close: '120.50', low: '114.2', high: '121', previous_close: '115.00', is_market_open: true, fifty_two_week: { low: '80.5', high: '130' } }))
  // newest first and as strings, the way the service sends them
  return new Response(JSON.stringify({ status: 'ok', values: [{ datetime: '2026-03-05', close: '115.0' }, { datetime: '2026-03-04', close: '108.0' }] }))
})

const get = async () => (await GET(new Request('http://x/api/prices'))).json()

beforeEach(() => {
  state.holdings = [{ ticker: 'AAA', buy_date: '2026-03-02' }]
  state.cache = []
  state.lookups = []
  state.access = true
  state.isOwner = false
  calls.length = 0
  starts.length = 0
  fail = null
  process.env.TWELVE_DATA_API_KEY = 'test-key'
  vi.stubGlobal('fetch', fetchStub)
})
afterEach(() => vi.unstubAllGlobals())

describe('GET /api/prices', () => {
  it('fetches quote, daily and intraday once, parses them, then serves from cache', async () => {
    const a = await get()
    expect(calls.sort()).toEqual(['/quote:AAA:', '/time_series:AAA:1day', '/time_series:AAA:5min'])
    expect(a.quotes.AAA).toEqual({ price: 120.5, prevClose: 115, at: '2026-03-06', open: true, name: 'Aaa Inc', dayLow: 114.2, dayHigh: 121, yearLow: 80.5, yearHigh: 130 })
    expect(a.daily.AAA).toEqual([['2026-03-04', 108], ['2026-03-05', 115]])
    expect(a.delayed).toBe(false)
    calls.length = 0
    const b = await get()
    expect(calls).toEqual([])
    expect(b.quotes.AAA.price).toBe(120.5)
  })

  it('fetches at least a year of daily history, even for a recent purchase', async () => {
    state.holdings = [{ ticker: 'AAA', buy_date: new Date().toISOString().slice(0, 10) }]
    await get()
    const yearAgo = new Date(Date.now() - 365 * 86_400_000).toISOString().slice(0, 10)
    expect(starts[0] < yearAgo).toBe(true)
  })

  it('refreshes a cached quote saved before company names were kept', async () => {
    await get()
    state.cache = state.cache.map((r) => (r.kind === 'quote' ? { ...r, data: { price: 1, prevClose: 1, at: '2026-03-06', open: false } } : r))
    calls.length = 0
    await get()
    expect(calls).toEqual(['/quote:AAA:'])
  })

  it('never makes more than 8 lookups per call and reports the rest as pending', async () => {
    state.holdings = ['A', 'B', 'C', 'D', 'E'].map((ticker) => ({ ticker, buy_date: '2026-03-02' }))
    const a = await get()
    expect(calls).toHaveLength(8)
    expect(a.pending).toBe(true)
    expect(Object.keys(a.quotes)).toHaveLength(5) // quotes come first
  })

  it('keeps showing cached values with a delayed flag when the service fails', async () => {
    await get()
    state.cache = state.cache.map((r) => ({ ...r, fetched_at: '2026-01-01T00:00:00Z' }))
    fail = { code: 429, message: 'You have run out of API credits' }
    const b = await get()
    expect(b.delayed).toBe(true)
    expect(b.reason).toBe('limit')
    expect(b.quotes.AAA.price).toBe(120.5)
    expect(b.daily.AAA).toHaveLength(2)
  })

  it('remembers an unknown ticker instead of retrying it', async () => {
    state.holdings = [{ ticker: 'NOPE', buy_date: '2026-03-02' }]
    const a = await get()
    expect(a.unknown).toEqual(['NOPE'])
    expect(a.delayed).toBe(false)
    calls.length = 0
    await get()
    expect(calls).toEqual([])
  })

  it('refetches history when an earlier purchase is added', async () => {
    await get()
    calls.length = 0
    state.holdings = [{ ticker: 'AAA', buy_date: '2025-01-01' }]
    await get()
    expect(calls).toEqual(['/time_series:AAA:1day'])
  })

  it('shares cached prices between users', async () => {
    await get()
    calls.length = 0
    state.lookups = []
    const b = await get()
    expect(calls).toEqual([])
    expect(b.quotes.AAA.price).toBe(120.5)
  })

  it('needs a subscription', async () => {
    state.access = false
    const res = await GET(new Request('http://x/api/prices'))
    expect(res.status).toBe(402)
    expect(calls).toEqual([])
  })

  it('stops looking up once the user has used their daily lookups, and serves the cache', async () => {
    state.lookups = [{ user_id: 'u1', day: new Date().toISOString().slice(0, 10), count: 120 }]
    const a = await get()
    expect(calls).toEqual([])
    expect(a).toMatchObject({ delayed: true, reason: 'limit', pending: false })
  })

  it('stops for everyone once the whole app is near the daily allowance', async () => {
    state.lookups = [{ user_id: 'someone-else', day: new Date().toISOString().slice(0, 10), count: 760 }]
    state.isOwner = true
    const a = await get()
    expect(calls).toEqual([])
    expect(a.reason).toBe('limit')
  })

  it('counts lookups per user and caps how many tickers a subscriber tracks', async () => {
    state.holdings = 'ABCDEFGHIJKL'.split('').map((ticker) => ({ ticker, buy_date: '2026-03-02' }))
    const a = await get()
    expect(a.capped).toEqual(['K', 'L'])
    expect(state.lookups[0].count).toBe(8)
  })

  it('answers with cached data and delayed when no key is set', async () => {
    delete process.env.TWELVE_DATA_API_KEY
    const a = await get()
    expect(calls).toEqual([])
    expect(a).toMatchObject({ configured: false, delayed: true, quotes: {} })
  })
})
