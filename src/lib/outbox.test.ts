import { expect, test } from 'vitest'
import { Missing, Outbox, Refused, type Entry, type Remote } from './outbox'

const e = (id: string, n = 0): Entry => ({ id, type: 'try', at: `2026-12-24T10:00:0${n}Z`, data: { n } })
const shelf = () => {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
}
function account() {
  const db = new Map<string, Entry>()
  const net = { mode: 'on' as 'on' | 'off' | 'missing', bad: '' }
  const check = () => {
    if (net.mode === 'off') throw new TypeError('Failed to fetch')
    if (net.mode === 'missing') throw new Missing()
  }
  const remote: Remote = {
    read: async () => (check(), [...db.values()]),
    put: async (rows) => {
      check()
      if (rows.some((r) => r.id === net.bad)) throw new Refused()
      rows.forEach((r) => db.set(r.id, r))
    },
    del: async (ids) => (check(), ids.forEach((id) => db.delete(id))),
  }
  return { db, net, remote }
}

test('offline work stays, survives a reload, and is sent once back', async () => {
  const a = account(), s = shelf()
  a.net.mode = 'off'
  const o = new Outbox('k', a.remote, s)
  await o.put(e('1'), e('2'))
  expect(o.waiting).toBe(2)
  const again = new Outbox('k', a.remote, s)
  expect([...again.rows.keys()]).toEqual(['1', '2'])
  a.net.mode = 'on'
  await again.pull()
  expect([a.db.size, again.waiting, again.home]).toEqual([2, 0, 'account'])
})
test('works with no table, and catches up when there is one', async () => {
  const a = account()
  a.net.mode = 'missing'
  const o = new Outbox('k', a.remote, shelf())
  await o.put(e('1'))
  await o.pull()
  expect([o.home, o.rows.size, o.waiting]).toEqual(['device', 1, 1])
  a.net.mode = 'on'
  await o.pull()
  expect([o.home, a.db.size, o.waiting]).toEqual(['account', 1, 0])
})
test('a delete made offline is not undone by the next read', async () => {
  const a = account(), o = new Outbox('k', a.remote, shelf())
  await o.put(e('1'), e('2'))
  a.net.mode = 'off'
  await o.del('1')
  a.net.mode = 'on'
  await o.pull()
  expect([...o.rows.keys()]).toEqual(['2'])
  expect([...a.db.keys()]).toEqual(['2'])
})
test('changed while it was being sent: the newer one goes too', async () => {
  const a = account(), o = new Outbox('k', a.remote, shelf())
  const first = o.put(e('1', 1))
  o.put(e('1', 2))
  await first
  expect([a.db.get('1')?.data.n, o.waiting]).toEqual([2, 0])
})
test('one row the account refuses does not hold up the others', async () => {
  const a = account()
  a.net.bad = '2'
  const o = new Outbox('k', a.remote, shelf())
  await o.put(e('1'), e('2'), e('3'))
  expect([...a.db.keys()]).toEqual(['1', '3'])
  expect([o.waiting, o.rows.size]).toEqual([1, 3])
})
test('other devices show up; what waits here wins', async () => {
  const a = account(), o = new Outbox('k', a.remote, shelf())
  a.db.set('9', e('9', 1))
  a.net.mode = 'off'
  await o.put(e('9', 5))
  a.net.mode = 'on'
  a.db.set('8', e('8'))
  await o.pull()
  expect(o.rows.size).toBe(2)
  expect(a.db.get('9')?.data.n).toBe(5)
})
test('a full browser keeps going and never drops what is waiting', async () => {
  const a = account(), s = shelf()
  a.net.mode = 'off'
  const o = new Outbox('k', a.remote, { getItem: s.getItem, setItem: () => { throw new Error('QuotaExceeded') } })
  await o.put(e('1'))
  expect([o.rows.size, o.waiting]).toEqual([1, 1])
})

test('a save made while a read is on its way back is not lost', async () => {
  const a = account()
  let land = () => {}
  const slow: Remote = { ...a.remote, read: async () => { const old = [...a.db.values()]; await new Promise<void>((r) => (land = r)); return old } }
  await a.remote.put([e('gone')])
  const o = new Outbox('k', slow, shelf())
  const pull = o.pull()
  await new Promise((r) => setTimeout(r, 5))
  await o.put(e('new'))
  await o.del('gone')
  land()
  await pull
  expect([...o.rows.keys()]).toEqual(['new'])
})
