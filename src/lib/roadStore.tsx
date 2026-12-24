import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useOutbox } from './account'
import { useAuth } from './auth'
import { dayKey, today } from './format'
import type { Entry, RoadType } from './outbox'
import { addDays, bringForward, changed, finishWeek, keepWeek, LATER, MAX_FINDS, moveWeek, roadEnd, unkeepWeek, type Find, type NewWeek, type RoadPart, type Topic, type Week } from './road'
import { asMine, compare, isBackup, settle, makeBackup, readBackup, restoreRows, roadFrom, rowsFromRoad, type Backup, type Compare } from './roadFile'
import { dropTape, loadTape, saveTape, sendTapes, toBytes, toText, waitingTapes, type Recorded } from './tapes'

const stamp = () => new Date().toISOString()

function useStore(uid: string) {
  const { box, version } = useOutbox(`life-os:road:v1:${uid}`, 'road')
  const road = useMemo(() => roadFrom(box.rows.values()), [box, version])
  const [loose, setLoose] = useState(0)
  // changes from two devices can put two weeks on the same dates: the later one moves on
  useEffect(() => {
    if (box.home !== 'account' || box.waiting) return
    const moved = changed(road.weeks, settle(road.weeks))
    if (moved.length) box.put(...moved.map(({ id, ...data }): Entry => ({ id, type: 'week', at: stamp(), data })))
  }, [box, road])

  const count = () => waitingTapes(uid).then(setLoose, () => {})
  useEffect(() => {
    const send = () => sendTapes(uid).then(count)
    send()
    const t = window.setInterval(send, 60_000)
    window.addEventListener('online', send)
    return () => {
      window.clearInterval(t)
      window.removeEventListener('online', send)
    }
  }, [uid])

  const actions = useMemo(() => {
    const row = <T extends { id: string }>(type: RoadType, { id, ...data }: T): Entry => ({ id, type, at: stamp(), data })
    const now = () => roadFrom(box.rows.values())
    /** Saves rows and gives back a way to undo exactly that. */
    const put = (rows: Entry[], gone: string[] = []) => {
      const ids = [...rows.map((r) => r.id), ...gone]
      const before = ids.map((id) => box.rows.get(id))
      if (rows.length) box.put(...rows)
      if (gone.length) box.del(...gone)
      return () => {
        // the account keeps a finished line unless it is told which one to let go of
        const back = before.flatMap((r) => (r ? [{ ...r, at: stamp(), data: r.type === 'week' && !r.data.done && box.rows.get(r.id)?.data.done ? { ...r.data, undid: box.rows.get(r.id)!.data.done } : r.data }] : []))
        const fresh = ids.filter((_, i) => !before[i])
        if (back.length) box.put(...back)
        if (fresh.length) box.del(...fresh)
      }
    }
    const weeks = (next: Week[]) => put(changed(now().weeks, next).map((w) => row('week', w)))
    const full = (to: string, not?: string) => to !== LATER && now().finds.filter((f) => f.to === to && f.id !== not).length >= MAX_FINDS

    return {
      finish: (id: string, line: string) => weeks(finishWeek(now().weeks, id, line.trim(), today())),
      /** The line can always be put better. The week stays done. */
      rewrite: (w: Week, line: string) => weeks(now().weeks.map((x) => (x.id === w.id ? { ...x, done: { on: x.done?.on ?? today(), line: line.trim() } } : x))),
      keep: (id: string) => weeks(keepWeek(now().weeks, id)),
      unkeep: (id: string) => weeks(unkeepWeek(now().weeks, id, today())),
      bring: (id: string) => weeks(bringForward(now().weeks, id, today())),
      /** Changes what a week says, and its date if there is room. A string is why not. */
      editWeek(id: string, change: Partial<Week>, day?: string): (() => void) | string {
        const next = now().weeks.map((w) => (w.id === id ? { ...w, ...change } : w))
        const moved = day ? moveWeek(next, id, day, today(), roadEnd(now().parts)) : next
        return typeof moved === 'string' ? moved : weeks(moved)
      },
      /** When a part ends on a new day, the one after it starts the day after. Same the other way. */
      editPart(id: string, change: Partial<RoadPart>): (() => void) | string {
        const parts = now().parts
        const i = parts.findIndex((p) => p.id === id)
        const was = parts[i]
        const next = { ...was, ...change }
        if (next.start >= next.end) return 'It has to end after it starts.'
        const [prev, then] = [parts[i - 1], parts[i + 1]]
        const rows = [next]
        if (next.start !== was.start || next.end !== was.end) next.guess = false
        if (prev && next.start !== was.start) {
          if (next.start <= addDays(prev.start, 1)) return `That’s before “${prev.name}” starts.`
          if (was.start === addDays(prev.end, 1) || next.start <= prev.end) rows.push({ ...prev, end: addDays(next.start, -1) })
        }
        if (then && next.end !== was.end) {
          if (next.end >= addDays(then.end, -1)) return `That’s after “${then.name}” ends.`
          if (then.start === addDays(was.end, 1) || then.start <= next.end) rows.push({ ...then, start: addDays(next.end, 1) })
        }
        return put(rows.map((p) => row('part', p)))
      },
      nameMonth: (m: Topic, title: string) => put([row('month', { id: m.id ?? crypto.randomUUID(), key: m.key, skill: m.skill, pieces: m.pieces, title })]),
      /** Only ever adds weeks. */
      addWeeks(m: Topic, title: string, add: NewWeek[]) {
        const rows = add.map((w) => row('week', { ...w, id: crypto.randomUUID() }))
        if (m.pencil && title) rows.push(row('month', { id: m.id ?? crypto.randomUUID(), key: m.key, skill: m.skill, pieces: m.pieces, title }))
        return put(rows)
      },
      setCalling: (calling: boolean) => put([row('mode', { id: [...box.rows.values()].find((r) => r.type === 'mode')?.id ?? crypto.randomUUID(), calling })]),
      /** One score a day for each skill. The days before stay. */
      score(skill: string, level: number) {
        const old = now().scores.find((s) => s.skill === skill && s.on === today())
        return put([row('score', { id: old?.id ?? crypto.randomUUID(), skill, level, on: today() })])
      },
      full,
      /** Adds or moves a find. `swap` is the one that makes room: it goes to Later, not away. */
      saveFind(f: { id?: string; text: string; to: string; on?: string }, swap?: Find) {
        if (full(f.to, f.id) && !swap) return null
        return put([row('find', { id: f.id ?? crypto.randomUUID(), text: f.text.trim(), to: f.to, on: f.on ?? stamp() }), ...(swap ? [row('find', { ...swap, to: LATER })] : [])])
      },
      dropFind: (id: string) => put([], [id]),

      async addTape(r: Recorded, part: string) {
        const id = crypto.randomUUID()
        // the sound first: a tape with a name and no sound is worse than none
        await saveTape(uid, id, r.bytes, r.mime)
        const n = Math.max(0, ...now().tapes.map((t) => t.n)) + 1
        put([row('tape', { id, n, part, on: today(), seconds: Math.round(r.seconds) })])
        void sendTapes(uid).then(count)
      },
      async dropTape(id: string) {
        await dropTape(uid, id)
        put([], [id])
      },
      tape: (id: string) => loadTape(uid, id),

      /** Everything in one file. Says which tapes it could not get. */
      async backup(): Promise<{ file: Backup; lost: number[] }> {
        await box.pull()
        const lost: number[] = []
        const tapes = []
        for (const t of now().tapes) {
          const got = await loadTape(uid, t.id).catch(() => null)
          if (got) tapes.push({ id: t.id, mime: got.mime, data: toText(got.bytes) })
          else lost.push(t.n)
        }
        return { file: makeBackup([...box.rows.values()], tapes, stamp(), uid), lost }
      },
      backedUp: () => put([row('backup', { id: [...box.rows.values()].find((r) => r.type === 'backup')?.id ?? crypto.randomUUID(), on: today() })]),

      /** Looks inside a file without saving anything. */
      async look(text: string): Promise<{ kind: 'road'; add: Entry[] } | { kind: 'backup'; file: Backup; diff: Compare; tapes: number } | string> {
        let f: unknown
        try {
          f = JSON.parse(text)
        } catch {
          return 'That file can’t be read. Pick road.json, or a backup of your road.'
        }
        // so what other devices saved is known before anything is compared
        await box.pull()
        if (isBackup(f)) {
          const read = readBackup(f)
          if (typeof read === 'string') return read
          const file = await asMine(read, box.rows, uid)
          return { kind: 'backup', file, diff: compare(box.rows, file.rows), tapes: file.tapes.length }
        }
        const rows = await rowsFromRoad(f, uid)
        return typeof rows === 'string' ? rows : { kind: 'road', add: rows.filter((r) => !box.rows.has(r.id)) }
      },
      loadRoad: (add: Entry[]) => put(add.filter((r) => !box.rows.has(r.id))),
      async restore(file: Backup, useFile: boolean) {
        // the words first, so a tape that won't fit can't hold them up
        const rows = restoreRows(box.rows, file.rows, useFile, stamp())
        if (rows.length) box.put(...rows)
        const failed: number[] = []
        for (const t of file.tapes) {
          try {
            const here = await loadTape(uid, t.id).catch(() => null)
            if (!here) await saveTape(uid, t.id, toBytes(t.data), t.mime)
          } catch {
            failed.push(Number(file.rows.find((r) => r.id === t.id)?.data.n ?? 0))
          }
        }
        void sendTapes(uid).then(count)
        return failed
      },
    }
  }, [box, uid])

  const backedUp = [...box.rows.values()].find((r) => r.type === 'backup')?.data.on as string | undefined
  return { road, ...actions, home: box.home, noRoom: box.full, waiting: box.waiting, cantReach: box.failed, loose, lastBackup: backedUp && dayKey(backedUp), empty: !road.weeks.length && !road.parts.length, everything: () => [...box.rows.values()] }
}

export type RoadStore = ReturnType<typeof useStore>
const Ctx = createContext<RoadStore | null>(null)

export function RoadProvider({ children }: { children: ReactNode }) {
  return <Ctx.Provider value={useStore(useAuth().session!.user.id)}>{children}</Ctx.Provider>
}
export function useRoad() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useRoad outside RoadProvider')
  return v
}
