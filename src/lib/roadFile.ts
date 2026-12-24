/** The road as saved rows, and as one file you can keep. */
import { calm, type Entry, type RoadType } from './outbox'
import { addDays, after, inOrder, isDay, LATER, MAX_FINDS, mondayOf, type Find, type Month, type Road, type RoadPart, type Score, type Skill, type Tape, type Week } from './road'

type Raw = Record<string, unknown>
const str = (v: unknown) => (typeof v === 'string' ? v : '')
const list = (v: unknown) => (Array.isArray(v) ? v : []) as Raw[]
const words = (v: unknown) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []) as string[]
/** Older than anything written by hand, so a fresh copy of the road never beats a change. */
export const SEED_AT = '2000-01-01T00:00:00.000Z'

/** The same thing always gets the same id for the same person, so loading twice can't double it. The setup in Supabase makes ids the same way. */
export async function idFor(uid: string, key: string) {
  const b = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${uid}:${key}`)))
  const h = [...b.slice(0, 16)].map((x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

/** road.json as rows. A string is what to tell the person. */
export async function rowsFromRoad(file: unknown, uid: string): Promise<Entry[] | string> {
  const r = file as Raw
  const bad = 'That doesn’t look like your road. Pick road.json, or a backup of your road.'
  if (!r || typeof r !== 'object' || !list(r.skills).length || !list(r.parts).length || !list(r.weeks).length) return bad
  if (list(r.weeks).some((w) => !isDay(w.start) || !str(w.title)) || list(r.parts).some((p) => !isDay(p.start) || !isDay(p.end) || !str(p.id))) return bad
  const row = async (type: RoadType, key: string, data: Raw): Promise<Entry> => ({ id: await idFor(uid, `${type}:${key}`), type, at: SEED_AT, data })
  const months = list(r.months)
  return Promise.all([
    row('info', 'info', { levels: words(r.levels) }),
    ...list(r.skills).map((s, n) => row('skill', str(s.id), { key: str(s.id), n, name: str(s.name), what: str(s.what), amazing: str(s.amazing) })),
    ...list(r.parts).map((p) => row('part', str(p.id), { key: str(p.id), name: str(p.name), start: p.start, end: p.end, skill: str(p.skill), title: str(p.title), note: str(p.note), pieces: words(p.pieces), guess: p.dates_are_guesses === true })),
    ...months.map((m) => row('month', str(m.id), { key: str(m.id), skill: str(m.skill), title: str(m.title), pieces: words(m.pieces) })),
    ...list(r.weeks).map((w) => {
      const month = str(w.month) || str(months.find((m) => (m.weeks as unknown[] | undefined)?.includes(w.n))?.id) || str(w.start).slice(0, 7)
      return row('week', String(w.n), { start: mondayOf(str(w.start)), len: 1, skill: str(w.skill), title: str(w.title), learn: str(w.learn), drill: str(w.drill), use: str(w.use), practice: str(w.practice) || str(w.use), got_it: str(w.got_it), book: str(w.book), why: str(w.why), month })
    }),
  ])
}

export function roadFrom(rows: Iterable<Entry>): Road {
  const all = [...rows].sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || a.id.localeCompare(b.id))
  const of = <T,>(type: RoadType) => all.filter((r) => r.type === type).map((r) => ({ ...r.data, id: r.id }) as T)
  const last = (type: RoadType) => all.filter((r) => r.type === type).at(-1)?.data
  return {
    levels: words(last('info')?.levels),
    skills: of<Skill & { key: string; n: number }>('skill').sort((a, b) => a.n - b.n).map(({ key, name, what, amazing }) => ({ id: key, name, what, amazing })),
    parts: of<RoadPart>('part').sort((a, b) => a.start.localeCompare(b.start)),
    months: of<Month>('month').sort((a, b) => a.key.localeCompare(b.key)),
    weeks: inOrder(of<Week>('week')),
    scores: of<Score>('score').sort((a, b) => a.on.localeCompare(b.on)),
    finds: of<Find>('find').sort((a, b) => a.on.localeCompare(b.on)),
    tapes: of<Tape>('tape').sort((a, b) => a.n - b.n),
    calling: last('mode')?.calling === true,
  }
}

/* ── one file ── */
export type TapeFile = { id: string; mime: string; data: string }
export type Backup = { app: 'life-os-road'; version: 1; saved: string; by?: string; rows: Entry[]; tapes: TapeFile[] }
export const makeBackup = (rows: Entry[], tapes: TapeFile[], saved: string, by: string): Backup => ({ app: 'life-os-road', version: 1, saved, by, rows: rows.filter((r) => r.type !== 'backup').map(calm), tapes })
const TYPES: string[] = ['info', 'mode', 'skill', 'part', 'month', 'week', 'score', 'find', 'tape'] satisfies RoadType[]
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
export const isBackup = (f: unknown): f is Backup => (f as Backup)?.app === 'life-os-road'
export function readBackup(f: Backup): Backup | string {
  if (f.version !== 1) return 'This backup is from a newer version of the app.'
  if (!Array.isArray(f.rows) || !Array.isArray(f.tapes)) return 'This backup is damaged. Try an older one.'
  const ok = f.rows.every((r) => UUID.test(r?.id) && TYPES.includes(r.type) && !Number.isNaN(Date.parse(r.at)) && r.data && typeof r.data === 'object') && f.tapes.every((t) => UUID.test(t?.id) && typeof t.data === 'string')
  const dated = f.rows.every((r) => r.type !== 'week' || (isDay(r.data.start) && Number(r.data.len) >= 1))
  return ok && dated ? f : 'This backup is damaged. Try an older one.'
}

/** A backup made under another login: the same things get the ids they have here, so nothing shows up twice. */
export async function asMine(f: Backup, here: Map<string, Entry>, uid: string): Promise<Backup> {
  if (!f.by || f.by === uid) return f
  const ids = new Map<string, string>()
  const weeks = f.rows.filter((r) => r.type === 'week').length
  // things that started here and are on their way back keep the ids they started with
  for (const x of here.values()) ids.set(await idFor(f.by, `from:${x.id}`), x.id)
  for (let n = 0; n <= weeks; n++) ids.set(await idFor(f.by, `week:${n}`), await idFor(uid, `week:${n}`))
  for (const r of f.rows) {
    if (ids.has(r.id)) continue
    const key = str(r.data.key)
    const one = r.type === 'info' || r.type === 'mode'
    const mine = one || key ? [...here.values()].find((x) => x.type === r.type && (one || x.data.key === key)) : undefined
    ids.set(r.id, mine?.id ?? (await idFor(uid, one ? `${r.type}:${r.type}` : key ? `${r.type}:${key}` : `from:${r.id}`)))
  }
  const to = <T extends { id: string }>(x: T): T => ({ ...x, id: ids.get(x.id) ?? x.id })
  return { ...f, by: uid, rows: f.rows.map(to), tapes: f.tapes.map(to) }
}

/** Same words in, same words out, whatever order a database hands the fields back in. */
export const same = (a: unknown, b: unknown): boolean => {
  const flat = (v: unknown): unknown => (Array.isArray(v) ? v.map(flat) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined && x !== null).sort(([x], [y]) => (x < y ? -1 : 1)).map(([k, x]) => [k, flat(x)])) : v)
  return JSON.stringify(flat(a)) === JSON.stringify(flat(b))
}
export type Compare = { missing: Entry[]; different: Entry[]; same: number }
export function compare(here: Map<string, Entry>, file: Entry[]): Compare {
  const out: Compare = { missing: [], different: [], same: 0 }
  for (const r of file) {
    const mine = here.get(r.id)
    if (!mine) out.missing.push(r)
    else if (same(mine.data, r.data)) out.same++
    else out.different.push(r)
  }
  return out
}

/** After two copies meet, no two weeks may sit on the same dates. Done ones stay put, the rest move later. */
export function settle(weeks: Week[]): Week[] {
  const taken = weeks.filter((w) => w.done)
  const moved = new Map<string, Week>()
  for (const w of inOrder(weeks.filter((x) => !x.done))) {
    let next = w
    for (let hit; (hit = taken.find((t) => t.start < after(next) && next.start < after(t))); ) next = { ...next, start: addDays(after(hit), 0) }
    taken.push(next)
    moved.set(w.id, next)
  }
  return weeks.map((w) => moved.get(w.id) ?? w)
}
/** The rows to save. Nothing here is ever deleted. `useFile` decides the ones that differ. */
export function restoreRows(here: Map<string, Entry>, file: Entry[], useFile: boolean, now: string): Entry[] {
  const c = compare(here, file)
  // a line you wrote since the backup stays, whichever you pick
  const newer = (r: Entry) => (here.get(r.id)?.data.done && !r.data.done ? { ...r.data, done: here.get(r.id)!.data.done } : r.data)
  const put = new Map([...c.missing, ...(useFile ? c.different.map((r) => ({ ...r, at: now, data: newer(r) })) : [])].map((r) => [r.id, r]))
  const all = new Map([...here, ...put])
  // five finds for each skill still holds: the ones that don't fit wait in Later
  for (const r of [...put.values()].filter((x) => x.type === 'find' && x.data.to !== LATER)) {
    if ([...all.values()].filter((x) => x.type === 'find' && x.data.to === r.data.to).length <= MAX_FINDS) continue
    const later = { ...r, at: now, data: { ...r.data, to: LATER } }
    put.set(r.id, later)
    all.set(r.id, later)
  }
  const before = roadFrom(all.values()).weeks
  for (const w of settle(before)) {
    const was = before.find((x) => x.id === w.id)!
    if (w.start === was.start) continue
    const r = all.get(w.id)!
    put.set(w.id, { ...r, at: now, data: { ...r.data, start: w.start } })
  }
  return [...put.values()]
}
