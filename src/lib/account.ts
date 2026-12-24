import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { Missing, Outbox, Refused, type Entry, type Remote } from './outbox'
import { supabase } from './supabase'

const PAGE = 1000

export const check = (error: { code?: string; message: string } | null, status: number) => {
  if (!error) return
  if (error.code === 'PGRST205' || error.code === '42P01') throw new Missing()
  // a signed-out or overloaded moment passes; a row that breaks a rule does not
  if ([400, 409, 413, 422].includes(status)) throw new Refused(error.message)
  throw new Error(error.message)
}

const remoteFor = (table: string): Remote => ({
  async read() {
    const rows: Entry[] = []
    for (;;) {
      const { data, error, status } = await supabase.from(table).select('id,type,at,data').order('id').range(rows.length, rows.length + PAGE - 1)
      check(error, status)
      rows.push(...(data as Entry[]))
      if (data!.length < PAGE) return rows
    }
  },
  async put(rows) {
    const { error, status } = await supabase.from(table).upsert(rows as never)
    check(error, status)
  },
  async del(ids) {
    const { error, status } = await supabase.from(table).delete().in('id', ids)
    check(error, status)
  },
})

/** Rows kept on this device first and in the account after, in step with other tabs and devices. */
export function useOutbox(key: string, table: string) {
  const box = useMemo(() => new Outbox(key, remoteFor(table), localStorage), [key, table])
  const version = useSyncExternalStore(box.subscribe, () => box.version)
  useEffect(() => {
    box.pull()
    // reading as well as sending, so what you tap next builds on what your other devices saved
    const seen = () => void (document.visibilityState === 'visible' ? box.pull() : box.waiting && box.flush())
    const back = () => void box.pull()
    const other = (e: StorageEvent) => e.key === box.key && box.adopt()
    const t = window.setInterval(seen, 30_000)
    window.addEventListener('online', back)
    window.addEventListener('storage', other)
    document.addEventListener('visibilitychange', seen)
    return () => {
      window.clearInterval(t)
      window.removeEventListener('online', back)
      window.removeEventListener('storage', other)
      document.removeEventListener('visibilitychange', seen)
    }
  }, [box])
  return { box, version }
}
