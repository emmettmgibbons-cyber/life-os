import { describe, expect, it } from 'vitest'
import { shiftDay, stageOf, streakOf } from './streak'

const T = '2026-12-23'
/** Days counted back from today: 0 is today. */
const run = (...ago: number[]) => streakOf(ago.map((n) => shiftDay(T, -n)), T)
const span = (from: number, to: number) => Array.from({ length: from - to + 1 }, (_, i) => to + i)

describe('streak', () => {
  it('starts at nothing', () => expect(run()).toMatchObject({ current: 0, best: 0, doneToday: false, freezes: 0 }))
  it('counts days in a row, whether or not today is done yet', () => {
    expect(run(0, 1, 2)).toMatchObject({ current: 3, doneToday: true })
    expect(run(1, 2, 3)).toMatchObject({ current: 3, doneToday: false })
  })
  it('ends after a missed day with no freeze, and keeps the best', () => expect(run(0, 2, 3, 4)).toMatchObject({ current: 1, best: 3 }))
  it('is gone once a whole day was missed', () => expect(run(2, 3)).toMatchObject({ current: 0, best: 2 }))
  it('earns a freeze at 7 and uses it on a missed day', () => {
    expect(run(...span(6, 0)).freezes).toBe(1)
    const s = run(...span(8, 2), 0)
    expect(s).toMatchObject({ current: 8, freezes: 0 })
    expect([...s.frozen]).toEqual([shiftDay(T, -1)])
  })
  it('holds two freezes at most, and two missed days use both', () => {
    expect(run(...span(20, 0)).freezes).toBe(2)
    expect(run(...span(23, 3), 0)).toMatchObject({ current: 22, freezes: 0 })
    expect(run(...span(24, 4), 0)).toMatchObject({ current: 1, best: 21 })
  })
  it('counts a day once and ignores days that have not come yet', () => expect(streakOf([T, T, shiftDay(T, 1)], T).current).toBe(1))
  it('crosses months and years', () => expect(streakOf(['2026-12-31', '2027-01-01'], '2027-01-01').current).toBe(2))
  it('grows a stage at each milestone', () => expect([0, 1, 2, 3, 7, 14, 30, 60, 100, 400].map(stageOf)).toEqual([0, 1, 1, 2, 3, 4, 5, 6, 7, 7]))
})
