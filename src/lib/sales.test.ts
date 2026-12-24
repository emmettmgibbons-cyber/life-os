import { test } from 'vitest'
import assert from 'node:assert/strict'
import * as Engine from './sales'

const E = Engine as any

const NOW = new Date(2027, 0, 13, 10, 0); // Wednesday
let id = 0
const call = (result: string, day = 12, extra: object = {}): any => ({ id: `c${++id}`, at: new Date(2027, 0, day, 10, 0).toISOString(), kind: 'cold', result, ...extra })
const many = (n: number, r: string, day?: number, x?: object): any[] => Array.from({ length: n }, () => call(r, day, x))

test('counts how far each call got', () => {
  const c = E.count([...many(10, 'no_answer'), ...many(3, 'front_desk'), call('hung_up'), ...many(2, 'owner_no'), call('interested'), call('booked')])
  assert.deepEqual([c.dials, c.pickups, c.owners, c.interested, c.booked], [18, 8, 4, 2, 1])
})
test('a yes with no date is not booked', () => assert.equal(E.count([call('interested')]).booked, 0))
test('a verbal yes is not a client until signed', () => {
  const y = { ...call('closed'), kind: 'closing', sampleWasSent: true }
  assert.equal(E.count([y]).closed, 0)
  assert.equal(E.count([{ ...y, signed: true }]).closed, 1)
})
test('no divide by zero', () => assert.ok(E.rates(E.count([])).every((r: any) => r.rate === null && r.text === 'nothing to judge yet')))
test('week is Monday to Sunday, local', () => {
  assert.equal(E.dayKey(E.weekStart(new Date(2027, 0, 17, 22))), '2027-01-11')
  assert.equal(E.dayKey(E.weekStart(new Date(2027, 0, 11, 0, 1))), '2027-01-11')
})
test('a date with no time stays on its own day', () => {
  assert.equal(E.dayKey('2027-01-13'), '2027-01-13')
  const s = [{ id: 1, name: 'A', stage: 'x', promise: { at: '2027-01-14' } }]
  assert.equal(E.nextAction({ now: NOW, ready: true, studios: s }).type, 'block')
})
test('behind only when blocks no longer fit the weekdays left', () => {
  assert.equal(E.week([], new Date(2027, 0, 13, 9)).behind, false); // Wed, 3 blocks, 3 days
  assert.equal(E.week([], new Date(2027, 0, 14, 9)).behind, true)
  assert.equal(E.week([], new Date(2026, 11, 24, 9)).behind, false); // before the start
})
test('no verdict on a small sample', () => assert.equal(E.weakStep([...many(40, 'no_answer'), ...many(5, 'owner_no')], NOW).kind, 'too_early'))
test('finds the lowest skill step once there is enough', () => {
  const r = E.weakStep([...many(30, 'no_answer'), ...many(14, 'owner_no'), ...many(9, 'interested'), call('booked')], NOW)
  assert.equal(r.kind, 'lowest'); assert.equal(r.step.key, 'booking'); assert.equal(r.step.text, '1 of 10')
})
test('a real drop beats a low number', () => {
  const old = [...new Array(10)].map((_, i) => ({ ...call('booked'), at: new Date(2026, 10, 2 + i).toISOString() }))
  const r = E.weakStep([...old, ...many(8, 'owner_no'), ...many(8, 'interested'), ...many(4, 'booked'), ...many(20, 'no_answer')], NOW)
  assert.equal(r.kind, 'dropped')
})
test('script stays locked under 300, and when the total is unknown', () => {
  assert.equal(E.scriptLock(299).locked, true); assert.equal(E.scriptLock(300).locked, false); assert.equal(E.scriptLock(null).known, false)
})
test('fix check tells not used apart from not working', () => {
  const fix = { words: 'x', moment: 'booking', measure: 'booking', setAt: new Date(2027, 0, 11).toISOString(), checkAfter: 4 }
  assert.equal(E.checkFix(fix, many(3, 'interested')).verdict, 'open')
  assert.equal(E.checkFix(fix, many(4, 'interested', 12, { usedFix: false })).verdict, 'not_used')
  assert.equal(E.checkFix(fix, many(4, 'booked', 12, { usedFix: true })).verdict, 'keep')
  assert.equal(E.checkFix(fix, many(4, 'interested', 12, { usedFix: true })).verdict, 'used_no_result')
  assert.equal(E.checkFix(fix, many(9, 'owner_no', 12, { usedFix: false })).chances, 0)
})
test('practice only before the start date or before it is cleared', () => {
  assert.equal(E.nextAction({ now: new Date(2026, 11, 24), ready: true }).type, 'practice')
  assert.equal(E.nextAction({ now: NOW, ready: false }).why, 'not_ready')
})
test('promises, then closing calls, then unsent samples, then strangers', () => {
  const d = NOW.toISOString(), early = new Date(2027, 0, 13, 9).toISOString()
  const s = [
    { id: 1, name: 'A', stage: 'accepted', sampleAcceptedAt: d },
    { id: 2, name: 'B', stage: 'booked', closingAt: early },
    { id: 3, name: 'C', stage: 'reached', promise: { at: d, what: 'recap' } },
  ]
  const go = (studios: any[]) => E.nextAction({ now: NOW, ready: true, studios })
  assert.equal(go(s).studio.name, 'C'); assert.equal(go(s.slice(0, 2)).studio.name, 'B')
  assert.equal(go(s.slice(0, 1)).type, 'sample_not_sent'); assert.equal(go([]).type, 'block')
})
test('never calls someone who said stop, or someone resting', () => {
  const s = [{ id: 1, name: 'A', stage: 'x', neverCall: true, closingAt: NOW.toISOString() }, { id: 2, name: 'B', stage: 'x', restUntil: '2027-03-01', closingAt: NOW.toISOString() }]
  assert.equal(E.nextAction({ now: NOW, ready: true, studios: s }).type, 'block')
})
test('brief holds real numbers and real quotes', () => {
  const b = E.brief({ now: NOW, ready: true, calls: [call('owner_no', 12, { studio: 'Flow', theirWords: "I don't want to spam people" })] })
  assert.match(b, /1 of 60 calls/); assert.match(b, /spam people/); assert.match(b, /too early/); assert.match(b, /team total unknown/)
})
test('a follow-up counts toward the 60 but not twice in the rates', () => {
  const c = E.count([call('interested'), { ...call('booked'), kind: 'follow_up' }])
  assert.deepEqual([c.calls, c.dials, c.interested, c.booked], [2, 1, 1, 0])
  const fix = { measure: 'booking', setAt: new Date(2027, 0, 11).toISOString(), checkAfter: 1 }
  assert.equal(E.checkFix(fix, [{ ...call('booked'), kind: 'follow_up', usedFix: true }]).verdict, 'keep')
})
test('a closing call later today does not block a block of calls', () => {
  const s = [{ id: 1, name: 'A', stage: 'booked', closingAt: new Date(2027, 0, 13, 17).toISOString() }]
  assert.equal(E.nextAction({ now: NOW, ready: true, studios: s }).type, 'block')
})
test('a weekend with a few calls left is not behind', () => {
  assert.equal(E.week(many(59, 'no_answer', 12), new Date(2027, 0, 16, 9)).behind, false)
  assert.equal(E.week(many(30, 'no_answer', 12), new Date(2027, 0, 16, 9)).behind, true)
})
test('a studio that said no, or was just spoken to, does not come back up', () => {
  const d = new Date(2027, 0, 11).toISOString()
  const go = (x: any) => E.nextAction({ now: NOW, ready: true, studios: [{ id: 1, name: 'A', sampleAcceptedAt: d, stage: 'accepted', ...x }] }).type
  assert.equal(go({}), 'sample_not_sent'); assert.equal(go({ stage: 'no' }), 'block')
  assert.equal(go({ lastAt: new Date(2027, 0, 13, 9, 30).toISOString() }), 'block')
  assert.equal(go({ sampleSentAt: d, nextAt: '2027-01-13' }), 'follow_up')
})
test('not asked is not the same as not said', () => {
  const fix = { measure: 'booking', setAt: new Date(2027, 0, 11).toISOString(), checkAfter: 2 }
  assert.equal(E.checkFix(fix, many(4, 'interested')).chances, 0)
})
test('logging a call moves the studio on, so the same one does not repeat', () => {
  const s = { id: 1, name: 'A', stage: 'accepted', sampleAcceptedAt: new Date(2027, 0, 11).toISOString(), promise: { at: '2027-01-13', what: 'email' } }
  const later = new Date(2027, 0, 13, 15), go = (x: any) => E.nextAction({ now: later, ready: true, studios: [x] }).type
  assert.equal(go(s), 'promise')
  const c = call('booked', 13), b = E.applyCall(s, c, new Date(2027, 0, 19, 10).toISOString())
  assert.equal(go(b), 'block'); assert.equal(b.stage, 'booked')
  assert.equal(go(E.applyCall(s, call('never_call', 13))), 'block')
  assert.equal(go(E.applyCall(s, call('no_answer', 13))), 'block')
  assert.equal(E.applyCall(s, call('owner_no', 13), '2027-04-01').nextAt, '2027-04-01')
  assert.equal(E.applyCall(b, { ...call('closed', 13), kind: 'closing' }).stage, 'yes_unsigned')
  assert.equal(E.applyCall(b, { ...call('closed', 13), kind: 'closing', signed: true }).stage, 'client')
})

test('nobody picking up settles nothing', () => {
  const at = new Date(2027, 0, 13, 10).toISOString(), c = call('no_answer', 13)
  const a = E.applyCall({ id: 1, name: 'A', stage: 'reached', nextAt: '2027-01-13' }, c)
  assert.deepEqual([a.stage, a.nextAt], ['reached', '2027-01-14'])
  assert.equal(E.applyCall({ id: 1, name: 'A', stage: 'accepted', sampleAcceptedAt: at, promise: { at: '2027-01-15', what: 'recap' } }, c).promise.at, '2027-01-15')
})
test('a no clears the meeting', () => {
  const s = E.applyCall({ id: 1, name: 'A', stage: 'booked', sampleAcceptedAt: NOW.toISOString(), closingAt: NOW.toISOString() }, call('owner_no', 13))
  assert.equal(s.closingAt, undefined)
  assert.equal(E.nextAction({ now: NOW, ready: true, studios: [s] }).type, 'block')
})

test('a missed call never demotes an offer, a stop can be undone, and a sent email is remembered', () => {
  const o = { id: 1, name: 'A', stage: 'offered', nextAt: '2027-01-13' }
  assert.equal(E.applyCall(o, call('no_answer', 13)).stage, 'offered')
  assert.equal(E.applyCall({ id: 1, name: 'A', stage: 'client' }, call('front_desk', 13)).nextAt, undefined)
  const n = E.applyCall(o, call('never_call', 13))
  assert.deepEqual([n.neverCall, n.stage, n.nextAt], [true, 'offered', '2027-01-13'])
  assert.ok(E.applyCall(o, { ...call('undated', 13), kind: 'closing', sampleWasSent: true }).sampleSentAt)
})
