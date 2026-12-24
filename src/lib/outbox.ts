/**
 * Practice, calls, studios and the road. Kept on this device first and sent to the account
 * after, so nothing is lost to a bad connection, and nothing waits for one.
 */
export type LogType = 'try' | 'line' | 'call' | 'studio' | 'sales' | 'coach'
export type RoadType = 'info' | 'mode' | 'backup' | 'skill' | 'part' | 'month' | 'week' | 'score' | 'find' | 'tape'
export type Entry = { id: string; type: LogType | RoadType; at: string; data: Record<string, unknown> }
/** Says 'missing' when the account has no table for this yet. */
export type Remote = {
  read: () => Promise<Entry[]>
  put: (rows: Entry[]) => Promise<void>
  del: (ids: string[]) => Promise<void>
}
export class Missing extends Error {}
/** The account answered and said no to these rows. Trying the same thing again soon will not help. */
export class Refused extends Error {}
type Saved = { rows: Entry[]; queue: [string, 'put' | 'del'][] }
type Shelf = Pick<Storage, 'getItem' | 'setItem'>

/** `done: null` tells the account to let go of a finished line. It's said once: kept, it would wipe a line written later. */
export const calm = (r: Entry): Entry => {
  if (r.type !== 'week' || r.data.done !== null) return r
  const { done: _, ...data } = r.data
  return { ...r, data }
}

const BATCH = 200
const KEEP = 1500

export class Outbox {
  rows = new Map<string, Entry>()
  private queue = new Map<string, 'put' | 'del'>()
  private listeners = new Set<() => void>()
  private busy: Promise<void> | null = null
  /** null until the account has answered once. */
  home: 'account' | 'device' | null = null
  version = 0
  /** This browser has no room left, so its own copy is out of date. */
  full = false
  /** The last try to read the account didn't get through. */
  failed = false

  constructor(
    readonly key: string,
    private remote: Remote,
    private shelf: Shelf,
  ) {
    this.adopt()
  }

  /** Read what this browser holds. Also how two open tabs stay in step. */
  adopt() {
    try {
      const s = JSON.parse(this.shelf.getItem(this.key) ?? 'null') as Saved | null
      if (!s) return
      this.rows = new Map(s.rows.map((r) => [r.id, r]))
      this.queue = new Map(s.queue)
      this.tell()
    } catch {
      /* unreadable copy: the account still has its own */
    }
  }
  get waiting() {
    return this.queue.size
  }
  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => void this.listeners.delete(fn)
  }
  private tell() {
    this.version++
    this.listeners.forEach((fn) => fn())
  }
  /** Reads on their way back, each with what changed here since it left. */
  private reads = new Set<Set<string>>()
  private keep() {
    const write = (rows: Entry[]) => this.shelf.setItem(this.key, JSON.stringify({ rows, queue: [...this.queue] } satisfies Saved))
    const all = [...this.rows.values()]
    this.full = false
    try {
      write(all)
    } catch {
      // full: old practice that is already in the account can go from this device
      const old = new Set(all.filter((r) => r.type === 'try' && !this.queue.has(r.id)).sort((a, b) => b.at.localeCompare(a.at)).slice(KEEP).map((r) => r.id))
      try {
        write(all.filter((r) => !old.has(r.id)))
      } catch {
        // blocked: it is still on screen, and still on its way to the account
        this.full = true
      }
    }
    this.tell()
  }

  private mark(id: string) {
    for (const r of this.reads) r.add(id)
  }
  put(...entries: Entry[]) {
    for (const e of entries) {
      this.mark(e.id)
      this.rows.set(e.id, e)
      this.queue.set(e.id, 'put')
    }
    this.keep()
    return this.flush()
  }
  del(...ids: string[]) {
    for (const id of ids) {
      this.mark(id)
      this.rows.delete(id)
      this.queue.set(id, 'del')
    }
    this.keep()
    return this.flush()
  }

  /** Send what is waiting. Safe to call at any time. */
  flush(): Promise<void> {
    this.busy ??= this.send().finally(() => (this.busy = null))
    return this.busy
  }
  private async send() {
    const refused = new Set<string>()
    try {
      for (;;) {
        const todo = [...this.queue].filter(([id]) => !refused.has(id))
        const kind = todo[0]?.[1]
        if (!kind) break
        const ids = todo.filter(([, k]) => k === kind).slice(0, BATCH).map(([id]) => id)
        await this.some(kind, ids, refused)
        this.home = 'account'
      }
    } catch (e) {
      // offline, or no table yet: it all stays here and goes next time
      if (e instanceof Missing) this.home = 'device'
      this.tell()
    }
  }
  private async some(kind: 'put' | 'del', ids: string[], refused: Set<string>) {
    const sent = ids.map((id) => this.rows.get(id))
    try {
      await (kind === 'put' ? this.remote.put(sent.filter((r) => r !== undefined)) : this.remote.del(ids))
    } catch (e) {
      if (!(e instanceof Refused)) throw e
      // one bad row must not hold up the rest
      if (ids.length === 1) return void refused.add(ids[0])
      for (const id of ids) await this.some(kind, [id], refused)
      return
    }
    // changed again while it was on its way: keep that one waiting
    ids.forEach((id, i) => {
      if (this.queue.get(id) !== kind || this.rows.get(id) !== sent[i]) return
      this.queue.delete(id)
      if (sent[i]) this.rows.set(id, calm(sent[i]))
    })
    this.keep()
  }

  /** Bring in what other devices saved. What is still waiting here, or changed here since the read began, wins. */
  async pull() {
    await this.flush()
    const touched = new Set(this.queue.keys())
    this.reads.add(touched)
    try {
      const rows = await this.remote.read()
      for (const id of this.queue.keys()) touched.add(id)
      const next = new Map(rows.filter((r) => !touched.has(r.id)).map((r) => [r.id, calm(r)]))
      for (const id of touched) {
        const mine = this.rows.get(id)
        if (mine) next.set(id, mine)
      }
      this.rows = next
      this.home = 'account'
      this.failed = false
      this.keep()
    } catch (e) {
      this.failed = !(e instanceof Missing)
      if (e instanceof Missing) this.home = 'device'
      this.tell()
    } finally {
      this.reads.delete(touched)
    }
  }
}
