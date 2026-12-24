import { createContext, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from 'react'
import { useAuth } from './auth'
import type { Side } from './book'
import { linesBy, type Attempt, type Line, type Sales } from './deck'
import { Missing, Outbox, Refused, type Entry, type Remote } from './outbox'
import { same, type KindKey } from './pushback'
import { withoutCall } from './takeBack'
import { applyCall, count, type Logged, type Studio } from './sales'
import { supabase } from './supabase'

const TABLE = 'sales_log'
export const logKey = (uid: string) => `life-os:log:v1:${uid}`
const PAGE = 1000

const check = (error: { code?: string; message: string } | null, status: number) => {
  if (!error) return
  if (error.code === 'PGRST205' || error.code === '42P01') throw new Missing()
  // a signed-out or overloaded moment passes; a row that breaks a rule does not
  if ([400, 409, 413, 422].includes(status)) throw new Refused(error.message)
  throw new Error(error.message)
}
const remote: Remote = {
  async read() {
    const rows: Entry[] = []
    for (;;) {
      const { data, error, status } = await supabase.from(TABLE).select('id,type,at,data').order('id').range(rows.length, rows.length + PAGE - 1)
      check(error, status)
      rows.push(...(data as Entry[]))
      if (data!.length < PAGE) return rows
    }
  },
  async put(rows) {
    const { error, status } = await supabase.from(TABLE).upsert(rows as never)
    check(error, status)
  },
  async del(ids) {
    const { error, status } = await supabase.from(TABLE).delete().in('id', ids)
    check(error, status)
  },
}

const NO_SALES: Sales = { price: '', ready: false, clients: 0, teamTouches: null, fix: null, pastFixes: [] }

function useStore(uid: string) {
  const box = useMemo(() => new Outbox(logKey(uid), remote, localStorage), [uid])
  const version = useSyncExternalStore(box.subscribe, () => box.version)

  useEffect(() => {
    box.pull()
    const send = () => void (box.waiting && box.flush())
    const seen = () => document.visibilityState === 'visible' && box.pull()
    const other = (e: StorageEvent) => e.key === box.key && box.adopt()
    const t = window.setInterval(send, 30_000)
    window.addEventListener('online', send)
    window.addEventListener('storage', other)
    document.addEventListener('visibilitychange', seen)
    return () => {
      window.clearInterval(t)
      window.removeEventListener('online', send)
      window.removeEventListener('storage', other)
      document.removeEventListener('visibilitychange', seen)
    }
  }, [box])

  const data = useMemo(() => {
    const of = <T,>(type: Entry['type']) => [...box.rows.values()].filter((r) => r.type === type).sort((a, b) => a.at.localeCompare(b.at)).map((r) => ({ ...r.data, id: r.id, at: r.at }) as T)
    const calls = of<Logged>('call')
    const sales = { ...NO_SALES, ...Object.assign({}, ...of<Partial<Sales>>('sales')) } as Sales
    return {
      tries: of<Attempt>('try'),
      lines: linesBy(of<Line>('line')),
      calls,
      studios: of<Studio>('studio'),
      // a client is a signed one, so the app stops saying you have none
      sales: { ...sales, clients: Math.max(sales.clients, count(calls).closed) },
    }
  }, [box, version])

  const actions = useMemo(() => {
    const entry = (type: Entry['type'], { id, at, ...rest }: { id: string; at: string }): Entry => ({ id, type, at, data: rest })
    const now = () => new Date().toISOString()
    return {
      addTry: (t: Omit<Attempt, 'id' | 'at'>) => void box.put(entry('try', { ...t, id: crypto.randomUUID(), at: now() } as Attempt)),
      /** Adds to what is known about this line. Everything not mentioned stays. */
      saveLine(line: string, change: Partial<Omit<Line, 'id' | 'at' | 'line'>>, call: Side | null = null) {
        const old = linesBy([...box.rows.values()].filter((r) => r.type === 'line').map((r) => ({ ...r.data, id: r.id, at: r.at }) as Line)).get(same(line))
        box.put(entry('line', { ...(old ?? { id: crypto.randomUUID(), line: line.trim(), call, source: 'card' }), ...change, at: now() } as Line))
      },
      saveStudio: (s: Studio) => void box.put(entry('studio', { ...s, at: now() })),
      /**
       * Saves a call and everything it changes, together: the studio it was with
       * and the line they said. Gives back a way to undo exactly that.
       */
      saveCall(call: Omit<Logged, 'id' | 'at'>, { next = null, line, side }: { next?: string | null; line?: { text: string; kind: KindKey | null | undefined }; side: Side }) {
        const at = now()
        const id = crypto.randomUUID()
        const rows: Entry[] = []
        const name = call.studio?.trim()
        const studios = [...box.rows.values()].filter((r) => r.type === 'studio')
        const old = studios.find((r) => (call.studioId ? r.id === call.studioId : name && String(r.data.name).trim().toLowerCase() === name.toLowerCase()))
        const full: Logged = { ...call, id, at, ...(next && { next }) }
        if (name || old) {
          const before = (old ? { ...old.data, id: old.id } : { id: crypto.randomUUID(), name, stage: 'new' }) as Studio
          if (call.owner) before.owner = call.owner
          full.studioId = before.id
          full.studio = before.name
          full.before = old ? { ...old.data } : null
          rows.push(entry('studio', { ...applyCall(before, full, next), at }))
        }
        rows.unshift(entry('call', full))
        if (line?.text.trim()) {
          const was = linesBy([...box.rows.values()].filter((r) => r.type === 'line').map((r) => ({ ...r.data, id: r.id, at: r.at }) as Line)).get(same(line.text))
          rows.push(entry('line', { ...(was ?? { id: crypto.randomUUID(), line: line.text.trim(), call: side }), source: 'call', plain: false, ...(line.kind !== undefined && { kind: line.kind }), at } as Line))
        }
        const before = rows.map((r) => [r.id, box.rows.get(r.id)] as const)
        box.put(...rows)
        return () => {
          const back = before.flatMap(([, r]) => (r ? [r] : []))
          const gone = before.flatMap(([i, r]) => (r ? [] : [i]))
          if (back.length) box.put(...back)
          if (gone.length) box.del(...gone)
        }
      },
      /** Takes a call back, and what it did to the studio. A studio you changed by hand since is left alone. */
      dropCall(id: string) {
        const back = withoutCall(id, [...box.rows.values()])
        if (back?.put.length) box.put(...back.put)
        if (back?.del.length) box.del(...back.del)
        box.del(id)
      },
      forgetLine: (id: string) => void box.del(id),
      // only what changed, as its own row: the newest wins, setting by setting, so an old device can't undo the rest
      saveSales(change: Partial<Sales>) {
        box.put(entry('sales', { ...change, id: crypto.randomUUID(), at: now() }))
      },
    }
  }, [box, uid])

  return { ...data, ...actions, waiting: box.waiting, home: box.home, everything: () => [...box.rows.values()] }
}

export type Log = ReturnType<typeof useStore>
const Ctx = createContext<Log | null>(null)

export function LogProvider({ children }: { children: ReactNode }) {
  return <Ctx.Provider value={useStore(useAuth().session!.user.id)}>{children}</Ctx.Provider>
}
export function useLog() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useLog outside LogProvider')
  return v
}
