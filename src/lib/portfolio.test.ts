import { describe, expect, it } from 'vitest'
import { dailyHistory, historyFor, incomeSummary, intradayHistory, positions, summarize, type Prices } from './portfolio'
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
    AAA: [['2026-02-27', 98], ['2026-03-02', 102], ['2026-03-03', 104], ['2026-03-04', 108], ['2026-03-05', 115]],
    BBB: [['2026-03-02', 51], ['2026-03-03', 52], ['2026-03-05', 48]], // no bar on 03-04
  },
  intraday: {
    AAA: [['2026-03-05 15:55:00', 115], ['2026-03-06 09:30:00', 116], ['2026-03-06 09:35:00', 118]],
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

describe('history', () => {
  it('values each day from the lots held that day', () => {
    expect(dailyHistory(holdings, prices, '2026-03-06')).toEqual([
      { t: '2026-03-02', value: 10 * 102 }, // 1020
      { t: '2026-03-03', value: 10 * 104 + 2 * 52 }, // 1144
      { t: '2026-03-04', value: 15 * 108 + 2 * 52 }, // 1724, BBB carried forward
      { t: '2026-03-05', value: 15 * 115 + 2 * 48 }, // 1821
      { t: '2026-03-06', value: 1890 }, // live
    ])
  })
  it('uses the buy price until a first close exists', () => {
    const h = [lot('NEW', 4, '2026-03-05', 25)]
    expect(dailyHistory(h, { quotes: {}, daily: {}, intraday: {} }, '2026-03-06')).toEqual([
      { t: '2026-03-05', value: 100 },
      { t: '2026-03-06', value: 100 },
    ])
  })
  it('filters by range and returns nothing without holdings', () => {
    expect(historyFor('1W', holdings, prices, '2026-03-11').map((x) => x.t)).toEqual(['2026-03-04', '2026-03-05', '2026-03-11'])
    expect(historyFor('All', holdings, prices, '2026-03-06')).toHaveLength(5)
    expect(historyFor('All', [], prices, '2026-03-06')).toEqual([])
  })
  it('builds the latest session from intraday bars', () => {
    expect(intradayHistory(holdings, prices)).toEqual([
      { t: '2026-03-06 09:30:00', value: 15 * 116 + 2 * 48 }, // BBB has no bar yet: yesterday's close
      { t: '2026-03-06 09:35:00', value: 15 * 118 + 2 * 46 },
    ])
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
