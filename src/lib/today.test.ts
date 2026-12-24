import { expect, test } from 'vitest'
import type { Attempt } from './deck'
import type { Logged, Studio } from './sales'
import { todayFor } from './today'

const NOW = new Date(2027, 0, 13, 10)
const base = { now: NOW, side: 'cold' as const, level: 2 as const, tries: [], deck: [], calls: [], studios: [], sales: { ready: true } }
const t = (line: string, kind: Attempt['kind'], guess = kind, more: object = {}) => ({ id: line, at: new Date(2027, 0, 12, 10).toISOString(), line, kind, guess, moves: { agree: true, ask: true }, call: 'cold', level: 2, ...more }) as unknown as Attempt
const call = (n: number): Logged[] => Array.from({ length: n }, (_, i) => ({ id: `${i}`, at: NOW.toISOString(), kind: 'cold', result: 'no_answer' }))

test('before outreach it is a practice app, and never behind', () => {
  const a = todayFor({ ...base, now: new Date(2026, 11, 24, 10) })
  expect(a.do.type).toBe('cards')
  expect(a.text).not.toMatch(/60|behind/)
})
test('someone who has not started sees something different from someone who has', () => {
  const kinds = ['brushoff', 'covered', 'doubt', 'money', 'stall'] as const
  const tries = Array.from({ length: 25 }, (_, i) => t(`l${i}`, kinds[i % 5], i % 5 === 4 ? 'doubt' : kinds[i % 5]))
  const b = todayFor({ ...base, sales: { ready: false }, tries })
  expect(b.text).toBe('You hear Stall and think Doubt. Do five of those.')
  expect(b.do).toMatchObject({ only: ['stall', 'doubt'] })
})
test('a real line from a call comes before more practice', () => {
  const b = todayFor({ ...base, sales: { ready: false }, deck: [{ line: 'My niece does it.', kind: 'covered', real: true }] })
  expect(b.text).toContain('“My niece does it”')
})
test('a promise beats everything, and names the studio', () => {
  const s: Studio = { id: 's', name: 'Flow', owner: 'Dana', stage: 'accepted', promise: { at: '2027-01-13', what: 'send the recap' } }
  expect(todayFor({ ...base, studios: [s] }).text).toBe('You told Dana at Flow you’d send the recap.')
})
test('in a block it counts down, after one it looks back', () => {
  expect(todayFor({ ...base, calls: call(6) }).text).toBe('14 calls left in this block.')
  expect(todayFor({ ...base, calls: call(20) }).text).toMatch(/^20 calls done this week/)
})

test('never says close when nothing is, and never asks for cold calls on the closing side', () => {
  expect(todayFor({ ...base, sales: { ready: false }, tries: [t('a', 'covered', 'covered', { shown: true })] }).text).not.toMatch(/close/)
  expect(todayFor({ ...base, side: 'closing', calls: call(7) }).do.type).toBe('cards')
})
