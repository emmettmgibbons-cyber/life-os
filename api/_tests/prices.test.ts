import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type Row = { symbol: string; kind: string; data: unknown; fetched_at: string }
const state = { holdings: [] as { ticker: string; buy_date: string }[], cache: [] as Row[] }

// A minimal stand-in for the user-scoped database client.
const db = {
  from: (table: string) => ({
    select: async () => ({ data: table === 'holdings' ? state.holdings : state.cache, error: null }),
    upsert: async (rows: Row[]) => {
      for (const r of rows) {
        state.cache = state.cache.filter((x) => !(x.symbol === r.symbol && x.kind === r.kind))
        state.cache.push({ symbol: r.symbol, kind: r.kind, data: r.data, fetched_at: r.fetched_at })
      }
      return { error: null }
    },
    delete: () => ({
      in: async (_: string, symbols: string[]) => {
        state.cache = state.cache.filter((x) => !symbols.includes(x.symbol))
        return { error: null }
      },
    }),
  }),
}
vi.mock('../_lib/auth.js', () => ({
  json: (body: unknown, status = 200) => new Response(JSON.stringify(body), { status }),
  requireOwner: async () => ({ id: 'u1', email: 'o@example.com', db }),
}))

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

  it('refetches history when an earlier purchase is added, and drops sold symbols', async () => {
    await get()
    calls.length = 0
    state.holdings = [{ ticker: 'AAA', buy_date: '2025-01-01' }]
    await get()
    expect(calls).toEqual(['/time_series:AAA:1day'])
    state.holdings = []
    await get()
    expect(state.cache).toEqual([])
  })

  it('answers with cached data and delayed when no key is set', async () => {
    delete process.env.TWELVE_DATA_API_KEY
    const a = await get()
    expect(calls).toEqual([])
    expect(a).toMatchObject({ configured: false, delayed: true, quotes: {} })
  })
})
