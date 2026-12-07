import { describe, expect, it } from 'vitest'
import { chartSeries, dayRange, incomeSummary, positions, rangeChange, salesSummary, sparkline, summarize, yearRange, type Prices } from './portfolio'
import type { Holding, Income } from './types'

const lot = (ticker: string, shares: number, buy_date: string, buy_price: number): Holding => ({ id: `${ticker}-${buy_date}`, ticker, shares, buy_date, buy_price })

// Hand-checked scenario. Today is Friday 2026-03-06.
const holdings = [lot('AAA', 10, '2026-03-02', 100), lot('AAA', 5, '2026-03-04', 110), lot('BBB', 2, '2026-03-03', 50)]
const prices: Prices = {
  quotes: {
    AAA: { price: 120, prevClose: 115, at: '2026-03-06 15:55:00', open: true },
    BBB: { price: 45, prevClose: 48, at: '2026-03-06 15:55:00', open: true },
  },
  daily: {
    AAA: [
      ['2026-02-27', 98],
      ['2026-03-02', 102],
      ['2026-03-03', 104],
      ['2026-03-04', 108],
      ['2026-03-05', 115],
    ],
    BBB: [
      ['2026-03-02', 51],
      ['2026-03-03', 52],
      ['2026-03-05', 48],
    ], // no bar on 03-04
  },
  intraday: {
    AAA: [
      ['2026-03-05 15:55:00', 115],
      ['2026-03-06 09:30:00', 116],
      ['2026-03-06 09:35:00', 118],
    ],
    BBB: [['2026-03-06 09:35:00', 46]],
  },
}

describe('positions and summary', () => {
  const pos = positions(holdings, prices)
  it('groups lots per stock with value, cost and gain', () => {
    const a = pos.find((x) => x.ticker === 'AAA')!
    expect(a.shares).toBe(15)
    expect(a.cost).toBe(10 * 100 + 5 * 110) // 1550
    expect(a.value).toBe(15 * 120) // 1800
    expect(a.gain).toBe(250)
    expect(a.gainPct).toBeCloseTo(250 / 1550, 10)
    expect(a.dayChange).toBe(15 * 5) // 75
    const b = pos.find((x) => x.ticker === 'BBB')!
    expect(b.value).toBe(90)
    expect(b.gain).toBe(-10)
    expect(b.dayChange).toBe(-6)
  })
  it('sorts by value and totals correctly', () => {
    expect(pos.map((x) => x.ticker)).toEqual(['AAA', 'BBB'])
    const s = summarize(pos)
    expect(s.value).toBe(1890)
    expect(s.cost).toBe(1650)
    expect(s.gain).toBe(240)
    expect(s.gainPct).toBeCloseTo(240 / 1650, 10)
    expect(s.dayChange).toBe(69)
    expect(s.dayChangePct).toBeCloseTo(69 / (1890 - 69), 10)
  })
  it('measures a lot bought today from its buy price, not yesterday', () => {
    const p = positions([lot('AAA', 10, '2026-03-06', 118)], prices)
    expect(p[0].dayChange).toBe(20)
  })
  it('falls back to the last daily close, then the buy price', () => {
    const noQuote = positions([lot('AAA', 1, '2026-03-02', 100)], { ...prices, quotes: {} })
    expect(noQuote[0].price).toBe(115)
    expect(noQuote[0].dayChange).toBe(0)
    const nothing = positions([lot('ZZZ', 3, '2026-03-02', 10)], { quotes: {}, daily: {}, intraday: {} })
    expect(nothing[0]).toMatchObject({ value: 30, gain: 0, priced: false })
    expect(summarize([]).gainPct).toBeNull()
  })
})

describe('chart', () => {
  const vals = (c: { points: { value: number }[] }) => c.points.map((x) => x.value)
  it('values each day from the lots held that day, with a dim line before the first purchase', () => {
    const c = chartSeries('All', holdings, prices, '2026-03-06')
    expect(c.points).toEqual([
      { t: '2026-02-27', value: 10 * 98, ghost: true }, // before buying: the first lot at that day's close
      { t: '2026-03-02', value: 10 * 102 }, // 1020
      { t: '2026-03-03', value: 10 * 104 + 2 * 52 }, // 1144
      { t: '2026-03-04', value: 15 * 108 + 2 * 52 }, // 1724, BBB carried forward
      { t: '2026-03-05', value: 15 * 115 + 2 * 48 }, // 1821
      { t: '2026-03-06', value: 1890 }, // live
    ])
    expect(c.boughtAt).toBe(1)
  })
  it('filters by range, and has no purchase marker when the range starts after it', () => {
    const c = chartSeries('1W', holdings, prices, '2026-03-11')
    expect(c.points.map((x) => x.t)).toEqual(['2026-03-04', '2026-03-05', '2026-03-11'])
    expect(c.boughtAt).toBeNull()
    expect(chartSeries('All', [], prices, '2026-03-06').points).toEqual([])
  })
  it('draws a stock bought today from its real closes before the purchase', () => {
    const c = chartSeries('1W', [lot('AAA', 2, '2026-03-06', 119)], prices, '2026-03-06')
    expect(c.points.map((x) => [x.value, Boolean(x.ghost)])).toEqual([
      [196, true],
      [204, true],
      [208, true],
      [216, true],
      [230, true],
      [240, false],
    ])
    expect(c.boughtAt).toBe(5)
  })
  it('holds a flat line with a note when no history is known', () => {
    const c = chartSeries('1M', [lot('NEW', 4, '2026-03-05', 25)], { quotes: {}, daily: {}, intraday: {} }, '2026-03-06')
    expect(vals(c)).toEqual([100, 100])
    expect(c.note).toMatch(/not available/)
  })
  it('builds the latest session from 5-minute bars, then the live price', () => {
    const c = chartSeries('1D', holdings, prices, '2026-03-06', '2026-03-06 09:40:00')
    expect(c.session).toBe('2026-03-06')
    expect(c.baseline).toBe(15 * 115 + 2 * 48)
    expect(vals(c)).toEqual([15 * 116 + 2 * 48, 15 * 118 + 2 * 46, 1890]) // BBB has no 09:30 bar: previous close
  })
  it('shows the last session on a weekend instead of a flat line', () => {
    const closed = { ...prices, quotes: { AAA: { ...prices.quotes.AAA, open: false }, BBB: { ...prices.quotes.BBB, open: false } } }
    const c = chartSeries('1D', holdings, closed, '2026-03-08', '2026-03-08 12:00:00')
    expect(c.session).toBe('2026-03-06')
    expect(c.points).toHaveLength(2)
  })
  it('joins the previous close to the latest price when there are no bars', () => {
    const c = chartSeries('1D', holdings, { ...prices, intraday: {} }, '2026-03-06', '2026-03-06 11:00:00')
    expect(c.points).toEqual([
      { t: '2026-03-06 09:30:00', value: 1821 },
      { t: '2026-03-06 11:00:00', value: 1890 },
    ])
    expect(c.note).not.toBeNull()
  })
})

describe('range change', () => {
  it('matches today and all-time figures', () => {
    expect(rangeChange('1D', holdings, prices, '2026-03-06')).toEqual({ change: 69, pct: 69 / 1821 })
    expect(rangeChange('All', holdings, prices, '2026-03-06').change).toBe(240)
  })
  it('measures lots held before the range from its first close, and newer lots from their buy price', () => {
    // 1W from 03-04: AAA 10 from 108, AAA 5 from its buy price 110, BBB from 52 (carried to 03-04)
    const r = rangeChange('1W', holdings, prices, '2026-03-11')
    expect(r.change).toBe(10 * 12 + 5 * 10 + 2 * -7)
    expect(r.pct).toBeCloseTo(156 / (1080 + 550 + 104), 10)
  })
})

describe('per stock', () => {
  it('sparkline is recent closes plus the live price', () => {
    expect(sparkline('AAA', prices, '2026-03-06', 7)).toEqual([98, 102, 104, 108, 115, 120])
    expect(sparkline('ZZZ', prices, '2026-03-06')).toEqual([])
  })
  it('ranges come from the quote, else from bars and closes', () => {
    expect(dayRange('AAA', { ...prices, quotes: { AAA: { ...prices.quotes.AAA, dayLow: 1, dayHigh: 2 } } })).toEqual({ low: 1, high: 2 })
    expect(dayRange('AAA', prices)).toEqual({ low: 116, high: 118 })
    expect(yearRange('AAA', prices, '2026-03-06')).toEqual({ low: 98, high: 120 })
  })
})

describe('income', () => {
  const inc = (amount: number, date: string, kind: Income['kind']): Income => ({ id: date + amount, amount, date, kind, note: '' })
  it('sums this month, all time, and by month', () => {
    const s = incomeSummary([inc(100, '2026-03-01', 'sale'), inc(50.5, '2026-03-05', 'other'), inc(200, '2026-02-10', 'sale'), inc(75, '2024-01-01', 'sale')], '2026-03-06', 3)
    expect(s.month).toBe(150.5)
    expect(s.monthSales).toBe(100)
    expect(s.monthOther).toBe(50.5)
    expect(s.allTime).toBe(425.5)
    expect(s.byMonth).toEqual([
      { month: '2026-01', sale: 0, other: 0, total: 0 },
      { month: '2026-02', sale: 200, other: 0, total: 200 },
      { month: '2026-03', sale: 100, other: 50.5, total: 150.5 },
    ])
  })
})

describe('salesSummary', () => {
  const inc = (amount: number, date: string, kind: 'sale' | 'other' = 'sale') => ({ id: `${amount}${date}`, amount, date, kind, note: '' })
  it('counts this month’s sales, their average and the biggest, ignoring other income', () => {
    const s = salesSummary([inc(25, '2026-12-01'), inc(40, '2026-12-05'), inc(100, '2026-12-06', 'other'), inc(30, '2026-11-20'), inc(10, '2026-10-02')], '2026-12-07')
    expect(s).toEqual({ count: 2, lastCount: 1, average: 32.5, biggest: 40, allTime: 4 })
  })
  it('has no average or biggest without sales this month, and handles January', () => {
    expect(salesSummary([inc(25, '2025-12-31')], '2026-01-03')).toEqual({ count: 0, lastCount: 1, average: null, biggest: null, allTime: 1 })
  })
})
