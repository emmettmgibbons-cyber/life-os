import { describe, expect, test } from 'vitest'
import { addDays, after, bringForward, cardsFor, changed, currentWeek, finishWeek, isDay, keepWeek, lastDay, monthInfo, monthKeys, mondayOf, moveWeek, partFor, planTarget, planText, readPlan, unkeepWeek, type Road, type RoadPart, type Week } from './road'

const wk = (n: number, x: Partial<Week> = {}): Week => ({ id: `w${n}`, start: addDays('2027-01-04', 7 * n), len: 1, skill: 'a', title: `Week ${n}`, learn: 'l', drill: 'd', use: 'u', practice: 'p', got_it: 'g', book: '', why: '', month: n < 4 ? '2027-01' : '2027-02', ...x })
const five = () => [0, 1, 2, 3, 4].map((n) => wk(n))
const at = (ws: Week[]) => Object.fromEntries(ws.map((w) => [w.id, w.start]))
const part = (key: string, start: string, end: string): RoadPart => ({ id: key, key, name: key, start, end, skill: 'b', title: `Part ${key}`, note: '', pieces: ['one', 'two'], guess: true })
const road = (x: Partial<Road> = {}): Road => ({ levels: ['no', 'calm', 'normal', 'bad day'], skills: [{ id: 'a', name: 'Aa', what: '', amazing: '' }, { id: 'b', name: 'Bb', what: '', amazing: '' }], parts: [part('p1', '2027-01-04', '2027-06-20'), part('p2', '2027-06-21', '2031-06-15')], months: [{ id: 'm1', key: '2027-01', skill: 'a', title: 'Jan', pieces: [] }, { id: 'm2', key: '2027-02', skill: 'a', title: 'Feb', pieces: [] }, { id: 'm3', key: '2027-03', skill: 'b', title: 'Mar', pieces: ['x', 'y'] }], weeks: five(), scores: [], finds: [], tapes: [], calling: false, ...x })
/** No two weeks ever sit on the same dates. */
const clear = (ws: Week[]) => {
  const s = [...ws].sort((a, b) => a.start.localeCompare(b.start))
  for (let i = 1; i < s.length; i++) expect(s[i].start >= after(s[i - 1]), `${s[i - 1].id} ${s[i - 1].start}+${s[i - 1].len} / ${s[i].id} ${s[i].start}`).toBe(true)
}

test('weeks run Monday to Sunday, over leap days and clock changes', () => {
  expect(mondayOf('2027-01-10')).toBe('2027-01-04')
  expect(mondayOf('2027-01-04')).toBe('2027-01-04')
  expect(addDays('2028-02-28', 2)).toBe('2028-03-01')
  expect(mondayOf('2027-03-14')).toBe('2027-03-08')
  expect(isDay('2027-02-30')).toBe(false)
  expect(currentWeek(five(), '2027-01-10')!.id).toBe('w0')
  expect(currentWeek(five(), '2027-01-11')!.id).toBe('w1')
  expect(currentWeek(five(), '2026-12-30')!.id).toBe('w0')
  expect(currentWeek(five(), '2028-01-01')).toBeUndefined()
})
test('keeping a week moves the rest back one, and it can be taken back', () => {
  const k = keepWeek(five(), 'w1')
  expect(at(k)).toEqual({ w0: '2027-01-04', w1: '2027-01-11', w2: '2027-01-25', w3: '2027-02-01', w4: '2027-02-08' })
  expect(lastDay(k[1])).toBe('2027-01-24')
  expect(currentWeek(k, '2027-01-19')!.id).toBe('w1')
  expect(unkeepWeek(k, 'w1', '2027-01-12')).toEqual(five())
  expect(unkeepWeek(k, 'w1', '2027-01-18')).toEqual(k)
  expect(changed(five(), k).length).toBe(4)
})
test('got it the same week you kept it: the extra week goes back', () => {
  const k = finishWeek(keepWeek(five(), 'w1'), 'w1', 'yes', '2027-01-17')
  expect(at(k)).toEqual(at(five()))
  expect(k[1]).toMatchObject({ len: 1, done: { line: 'yes', on: '2027-01-17' } })
  expect(at(finishWeek(keepWeek(five(), 'w1'), 'w1', 'yes', '2027-01-20')).w2).toBe('2027-01-25')
})
test('a later week swaps with this one', () => {
  const s = bringForward(five(), 'w3', '2027-01-13')
  expect(at(s)).toEqual({ w0: '2027-01-04', w1: '2027-01-25', w2: '2027-01-18', w3: '2027-01-11', w4: '2027-02-01' })
  expect(bringForward(s, 'w1', '2027-01-13')).toEqual(five())
})
test('a done week never moves. The one you want comes next', () => {
  const ws = five().map((w) => (w.id === 'w1' ? { ...w, done: { line: 'x', on: '2027-01-12' } } : w))
  const s = bringForward(ws, 'w4', '2027-01-13')
  expect(at(s)).toMatchObject({ w1: '2027-01-11', w4: '2027-01-18', w2: '2027-02-01' })
  clear(s)
})
test('one from before can come back in', () => {
  const s = bringForward(five(), 'w0', '2027-01-20')
  expect(at(s)).toEqual({ w0: '2027-01-18', w1: '2027-01-11', w2: '2027-01-25', w3: '2027-02-01', w4: '2027-02-08' })
})
test('dates changed by hand never land two weeks on one spot', () => {
  expect(at(moveWeek(five(), 'w2', '2027-01-29', '2027-01-05') as Week[])).toMatchObject({ w2: '2027-01-25', w3: '2027-01-18' })
  expect(at(moveWeek(five(), 'w2', '2027-03-03', '2027-01-05') as Week[]).w2).toBe('2027-03-01')
  expect(moveWeek(five(), 'w2', '2026-12-01', '2027-01-05')).toMatch(/later/)
  expect(moveWeek(five().map((w) => (w.id === 'w0' ? { ...w, done: { line: '', on: '' } } : w)), 'w2', '2027-01-04', '2027-01-05')).toMatch(/already/)
})
test('coming forward with a kept week leaves no hole', () => {
  const s = bringForward(bringForward(keepWeek(five(), 'w1'), 'w0', '2027-01-12'), 'w1', '2027-01-12')
  const at_ = [...s].map((w) => w.start).sort()
  expect(at_).toEqual([0, 1, 2, 3, 4].map((n) => addDays('2027-01-11', 7 * n)))
})
test('five hundred random taps never lose, double up or overlap a week', () => {
  let seed = 7
  const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n
  for (let run = 0; run < 12; run++) {
    let ws = Array.from({ length: 9 }, (_, n) => wk(n))
    let day = '2027-01-04'
    for (let i = 0; i < 500; i++) {
      const id = `w${rnd(9)}`
      const now = currentWeek(ws, day)
      const what = rnd(7)
      if (what === 0 && now) ws = keepWeek(ws, now.id)
      if (what === 1 && now) ws = unkeepWeek(ws, now.id, day)
      if (what === 2) ws = bringForward(ws, id, day)
      if (what === 3) {
        const m = moveWeek(ws, id, addDays(day, rnd(70)), day)
        if (typeof m !== 'string') ws = m
      }
      if (what === 4 && rnd(12) === 0) day = addDays(day, 1 + rnd(9))
      if (what === 5 && now && !now.done && rnd(20) === 0) ws = finishWeek(ws, now.id, 'x', day)
      expect(new Set(ws.map((w) => w.id)).size).toBe(9)
      expect(ws.every((w) => mondayOf(w.start) === w.start && w.len >= 1)).toBe(true)
      clear(ws)
    }
  }
})

describe('planning', () => {
  test('fills from the day after the last week to the end of the next month', () => {
    const t = planTarget(road(), '2027-02-03')!
    expect(t.month.key).toBe('2027-03')
    expect(t.slots).toEqual(['2027-02-08', '2027-02-15', '2027-02-22', '2027-03-01', '2027-03-08', '2027-03-15', '2027-03-22', '2027-03-29'])
  })
  test('years later it plans the month you are in, from the part you are in', () => {
    for (const [day, key] of [['2027-06-23', '2027-06'], ['2028-06-07', '2028-06'], ['2031-06-04', '2031-06']]) {
      const t = planTarget(road(), day)!
      expect(t.month).toMatchObject({ key, title: day < '2027-06-21' ? 'Part p1' : t.month.title, pencil: true })
      expect(t.slots[0]).toBe(mondayOf(day))
    }
    expect(planTarget(road(), '2031-06-04')!.slots).toEqual(['2031-06-02', '2031-06-09'])
    expect(planTarget(road(), '2031-06-16')).toBeNull()
    expect(partFor(road().parts, '2031-09-01')!.key).toBe('p2')
    expect(monthKeys(road()).at(-1)).toBe('2031-06')
    expect(monthInfo(road(), '2029-02')).toMatchObject({ title: 'Part p2', pencil: true, pieces: ['one', 'two'] })
  })
  test('an empty week in the middle can still be planned', () => {
    const hole = [...five(), wk(7, { month: '2027-02' })]
    expect(planTarget(road({ weeks: hole }), '2027-02-10')).toMatchObject({ month: { key: '2027-02' }, slots: ['2027-02-08', '2027-02-15'] })
    const far = [...five().slice(0, 4), wk(4, { start: '2030-06-03' })]
    expect(planTarget(road({ weeks: far }), '2027-02-10')!.slots[0]).toBe('2027-02-08')
    expect(moveWeek(five(), 'w4', '2072-01-04', '2027-01-05', '2031-06-15')).toMatch(/after the road/)
  })
  test('keeping weeks never skips a written topic', () => {
    let ws = five()
    for (let i = 0; i < 9; i++) ws = keepWeek(ws, 'w0')
    const t = planTarget(road({ weeks: ws }), '2027-04-15')!
    expect(t).toMatchObject({ month: { key: '2027-03', title: 'Mar' } })
    expect(t.slots[0]).toBe('2027-04-12')
  })
  const t = planTarget(road(), '2027-02-03')!
  const w = (start: string, x = {}) => ({ start, skill: 'b', title: 'T', learn: 'L', drill: 'D', use: 'U', practice: 'P', got_it: 'G', book: null, why: null, ...x })
  test('the block says it all, and comes back in', () => {
    const r = road({ weeks: five().map((x, i) => (i === 3 ? { ...x, done: { line: 'Slow works', on: '2027-01-31' } } : x)), scores: [{ id: 's', skill: 'a', level: 2, on: '2027-01-31' }], finds: [{ id: 'f', text: 'Smile first', to: 'a', on: '2027-01-02' }] })
    const s = planText(r, t, '2027-02-03')
    for (const x of ['Mar', '- x', 'Week 3: Slow works', 'Aa: 2 (normal)', 'Bb: not scored yet', 'Aa: Smile first', ...t.slots]) expect(s).toContain(x)
    const back = s.slice(s.indexOf('{\n')).replaceAll('"title": ""', '"title": "T"').replaceAll('"learn": ""', '"learn": "L"').replaceAll('"drill": ""', '"drill": "D"')
    const p = readPlan(back, r, t)
    expect(typeof p !== 'string' && p.weeks.map((x) => x.start)).toEqual(t.slots)
  })
  test('reads it out of a chat answer, curly quotes and all', () => {
    const p = readPlan('Here you go!\n```json\n' + JSON.stringify({ weeks: [w('2027-02-10')] }).replace(/"/g, '”') + '\n```\nGood luck.', road(), t)
    expect(p).toMatchObject({ weeks: [{ start: '2027-02-08', month: '2027-03', len: 1, why: '' }], skipped: [] })
  })
  test('leaves old weeks alone and says what it skipped', () => {
    const p = readPlan(JSON.stringify([w('2027-01-04', { title: 'Old' }), w('2027-02-08'), w('2027-02-09', { title: 'Twice' })]), road(), t)
    expect(typeof p !== 'string' && [p.weeks.length, p.skipped.length]).toEqual([1, 2])
  })
  test('says what is wrong in plain words', () => {
    expect(readPlan('no idea', road(), t)).toMatch(/can’t read/)
    expect(readPlan('{"weeks":[]}', road(), t)).toMatch(/no weeks/)
    expect(readPlan(JSON.stringify([w('2027-02-08', { drill: '' })]), road(), t)).toMatch(/how to practice/)
    expect(readPlan('[null]', road(), t)).toMatch(/missing/)
  })
})
test('cards only for weeks that are about them', () => {
  const c = (skill: string, title: string, drill: string, practice = '') => cardsFor({ skill, title, drill, practice })
  expect(c('cold', 'Past the brush-off', 'Do ten brush-off cards.')).toEqual({ side: 'cold', only: ['brushoff'], left: 10 })
  expect(c('objections', 'Sort them', 'Sort 20 lines.')).toEqual({ side: 'cold', only: null, left: 20 })
  expect(c('tonality', 'Slow down', 'Say it five times.')).toBeNull()
})
