import { expect, test } from 'vitest'
import type { Entry } from './outbox'
import { applyCall, type Logged, type Studio } from './sales'
import { withoutCall } from './takeBack'

/** Logs calls the way the app does. */
function account(...results: [Logged['result'], string?][]) {
  const db = new Map<string, Entry>()
  results.forEach(([result, next], i) => {
    const old = db.get('s'), at = `2027-01-1${i}T18:00:00.000Z`
    const { id: _, ...after } = applyCall({ name: 'Flow', stage: 'new', ...old?.data, id: 's' } as Studio, { id: `c${i}`, at, kind: 'cold', result }, next ?? null)
    db.set(`c${i}`, { id: `c${i}`, type: 'call', at, data: { kind: 'cold', result, studioId: 's', before: old ? { ...old.data } : null, ...(next && { next }) } })
    db.set('s', { id: 's', type: 'studio', at, data: after })
  })
  const drop = (id: string) => {
    const b = withoutCall(id, [...db.values()])
    b?.put.forEach((r) => db.set(r.id, r))
    b?.del.forEach((x) => db.delete(x))
    db.delete(id)
  }
  return { db, drop, studio: () => db.get('s')?.data }
}

test('taking back every call, in either order, leaves nothing behind', () => {
  for (const order of [['c0', 'c1'], ['c1', 'c0']]) {
    const a = account(['interested'], ['no_answer'])
    order.forEach(a.drop)
    expect(a.db.size).toBe(0)
  }
})
test('taking back an early call keeps what the later one did', () => {
  const a = account(['interested'], ['booked', '2027-01-20T18:00:00.000Z'])
  a.drop('c0')
  expect(a.studio()).toMatchObject({ stage: 'booked', closingAt: '2027-01-20T18:00:00.000Z', sampleAcceptedAt: '2027-01-11T18:00:00.000Z' })
})
test('a studio changed by hand is left alone', () => {
  const a = account(['interested'])
  a.db.set('s', { ...a.db.get('s')!, data: { ...a.studio(), promise: { at: '2027-01-15', what: 'recap' } } })
  a.drop('c0')
  expect(a.studio()?.promise).toBeTruthy()
})
