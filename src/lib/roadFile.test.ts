import { expect, test } from 'vitest'
import type { Entry } from './outbox'
import { after, currentWeek, inOrder, type Week } from './road'
import { asMine, compare, idFor, makeBackup, readBackup, restoreRows, roadFrom, rowsFromRoad, same, SEED_AT, settle } from './roadFile'
import { toBytes, toText, wav } from './tapes'

const U = '00000000-0000-0000-0000-000000000001'
const file = {
  levels: ['a', 'b', 'c', 'd'],
  skills: [{ id: 'x', name: 'X', what: 'w', amazing: 'z' }],
  parts: [{ id: 'p', name: 'P', start: '2026-12-21', end: '2027-06-20', skill: 'all', title: 'T', note: '', pieces: [], dates_are_guesses: true }],
  months: [{ id: '2027-01', skill: 'x', title: 'Jan', pieces: [], weeks: [0, 1] }],
  weeks: [0, 1].map((n) => ({ n, start: n ? '2026-12-28' : '2026-12-21', skill: 'x', title: `W${n}`, learn: 'l', drill: 'd', use: 'u', got_it: 'g', book: null, why: null })),
}
const rows = async () => (await rowsFromRoad(file, U)) as Entry[]
const map = (r: Entry[]) => new Map(r.map((x) => [x.id, x]))
const LATER = '2027-02-01T00:00:00.000Z'

test('loads, and the same file always makes the same rows', async () => {
  const a = await rows()
  expect(a).toEqual(await rows())
  expect(a.every((r) => r.at === SEED_AT)).toBe(true)
  const r = roadFrom(a)
  expect(r.weeks.map((w) => [w.title, w.month, w.practice])).toEqual([['W0', '2027-01', 'u'], ['W1', '2027-01', 'u']])
  expect(currentWeek(r.weeks, '2026-12-24')!.title).toBe('W0')
  expect(await idFor(U, 'week:0')).not.toBe(await idFor(U, 'week:1'))
})
test('says no to files that are not a road', async () => {
  for (const f of [null, 3, [], {}, { ...file, weeks: [] }, { ...file, weeks: [{ title: 'x', start: 'soon' }] }]) expect(typeof (await rowsFromRoad(f, U))).toBe('string')
})
test('a backup comes back exactly the same into an empty browser', async () => {
  const a = await rows()
  const b = readBackup(JSON.parse(JSON.stringify(makeBackup(a, [], LATER, U))))
  if (typeof b === 'string') throw new Error(b)
  const back = restoreRows(new Map(), b.rows, false, LATER)
  expect(back).toEqual(a)
  expect(roadFrom(back)).toEqual(roadFrom(a))
})
test('your words win unless you say so, and nothing is deleted', async () => {
  const a = await rows()
  const week = a.find((r) => r.data.title === 'W0')!
  const here = map(a.filter((r) => r.data.title !== 'W1'))
  here.set(week.id, { ...week, at: LATER, data: { ...week.data, learn: 'mine' } })
  expect(compare(here, a)).toMatchObject({ missing: [{ data: { title: 'W1' } }], different: [{ id: week.id }] })
  expect(restoreRows(here, a, false, LATER).map((r) => r.data.title)).toEqual(['W1'])
  expect(restoreRows(here, a, true, LATER).find((r) => r.id === week.id)).toMatchObject({ at: LATER, data: { learn: 'l' } })
})
test('weeks from two copies never land on the same dates', () => {
  const w = (id: string, start: string, len = 1, done = false) => ({ id, start, len, ...(done && { done: { line: 'x', on: start } }) }) as Week
  const s = inOrder(settle([w('a', '2027-01-04', 2), w('b', '2027-01-11'), w('c', '2027-01-11', 1, true), w('d', '2027-01-04')]))
  s.slice(1).forEach((x, i) => expect(x.start >= after(s[i])).toBe(true))
  expect(s.find((x) => x.id === 'c')!.start).toBe('2027-01-11')
})
test('damaged backups are turned away', () => {
  expect(readBackup({ app: 'life-os-road', version: 2 } as never)).toMatch(/newer/)
  expect(readBackup({ app: 'life-os-road', version: 1, rows: [{ id: 'x' }], tapes: [] } as never)).toMatch(/damaged/)
})
test('the order of fields does not matter', () => {
  expect(same({ a: 1, b: { c: [1, { d: 2, e: 3 }] } }, { b: { c: [1, { e: 3, d: 2 }] }, a: 1 })).toBe(true)
  expect(same({ a: [1, 2] }, { a: [2, 1] })).toBe(false)
})
test('tapes turn into text and back without losing a byte', () => {
  const w = wav(Float32Array.from({ length: 50_000 }, (_, i) => Math.sin(i / 9)))
  expect(w.byteLength).toBe(44 + 100_000)
  expect(new Uint8Array(toBytes(toText(w)))).toEqual(new Uint8Array(w))
})
test('an older backup can’t take away a line you wrote since', async () => {
  const a = await rows()
  const here = map(a)
  const w = a.find((r) => r.data.title === 'W0')!
  here.set(w.id, { ...w, at: LATER, data: { ...w.data, title: 'New name', done: { line: 'mine', on: '2026-12-27' } } })
  expect(restoreRows(here, a, true, LATER)[0].data).toMatchObject({ title: 'W0', done: { line: 'mine' } })
})
test('a backup from another login fits onto the road here instead of doubling it', async () => {
  const V = '00000000-0000-0000-0000-000000000002'
  const tape = await idFor(U, 'a tape')
  const theirs = [...(await rows()).map((r) => (r.data.title === 'W0' ? { ...r, at: LATER, data: { ...r.data, done: { line: 'mine', on: '2026-12-27' } } } : r)), { id: tape, type: 'tape', at: LATER, data: { n: 1 } } as Entry]
  const here = map((await rowsFromRoad(file, V)) as Entry[])
  const f = await asMine(makeBackup(theirs, [{ id: tape, mime: 'a', data: '' }], LATER, U), here, V)
  expect(compare(here, f.rows)).toMatchObject({ missing: [{ type: 'tape' }], different: [{ data: { title: 'W0' } }] })
  expect(f.tapes[0].id).toBe(f.rows.at(-1)!.id)
  expect(f.tapes[0].id).not.toBe(tape)
  const again = await asMine(makeBackup(theirs, [], LATER, U), here, V)
  expect(again.rows).toEqual(f.rows)
})
test('loading a backup never leaves six finds in one skill', () => {
  const find = (n: number) => ({ id: `f${n}`, type: 'find', at: LATER, data: { to: 'x', text: `${n}`, on: LATER } }) as Entry
  const out = restoreRows(map([2, 3, 4, 5, 6].map(find)), [1, 2, 3, 4, 5].map(find), false, LATER)
  expect(out).toMatchObject([{ id: 'f1', data: { to: 'later' } }])
})
test('a backup that goes to another login and back adds nothing twice', async () => {
  const V = '00000000-0000-0000-0000-000000000002'
  const mine = [...(await rows()), { id: await idFor(U, 'planned'), type: 'week', at: LATER, data: { ...(await rows()).find((r) => r.type === 'week')!.data, start: '2027-08-02' } } as Entry]
  const there = await asMine(makeBackup(mine, [], LATER, U), new Map(), V)
  const back = await asMine(makeBackup(there.rows, [], LATER, V), map(mine), U)
  expect(compare(map(mine), back.rows)).toEqual({ missing: [], different: [], same: mine.length })
})
