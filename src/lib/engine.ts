/**
 * Activity data. Pure functions only: entries + activity types in, everything the UI shows out.
 * Amounts are kept in their own unit (minutes, pages, reps); nothing is converted to points.
 */
import { addDays, computeStreak, dayKey, startOfWeek } from './time'

export type Unit = 'minutes' | 'pages' | 'reps'
export const UNITS: Unit[] = ['minutes', 'pages', 'reps']
export const UNIT_SHORT: Record<Unit, string> = { minutes: 'min', pages: 'pages', reps: 'reps' }
export const UNIT_ONE: Record<Unit, string> = { minutes: 'min', pages: 'page', reps: 'rep' }

export type ActivityType = { id: string; label: string; unit: Unit; builtin?: boolean }

/** What is stored. */
export type Entry = {
  id: string
  hash: string
  type: string
  amount: number
  note?: string
  /** day the activity happened, YYYY-MM-DD */
  date: string
  /** that day at the time it was logged; orders entries within a day */
  ts: number
  build: number
  /** legacy (v1.3 quest ticks); ignored */
  quest?: unknown
}

/** What the UI reads: an entry plus its type's label and unit. */
export type Item = Entry & { label: string; unit: Unit }

export type Rules = { types: ActivityType[] }

export const DEFAULT_TYPES: ActivityType[] = [
  { id: 'workout', label: 'Workout', unit: 'minutes', builtin: true },
  { id: 'reading', label: 'Reading', unit: 'pages', builtin: true },
  { id: 'coding', label: 'Coding', unit: 'minutes', builtin: true },
  { id: 'sales', label: 'Sales', unit: 'minutes', builtin: true },
]
export const DEFAULT_RULES: Rules = { types: DEFAULT_TYPES }

export const slug = (s: string) =>
  s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32)

export function fallbackType(id: string): ActivityType {
  return { id, label: id.replace(/-/g, ' ').replace(/^\w/, (c) => c.toUpperCase()), unit: 'minutes' }
}

export type Totals = { minutes: number; pages: number; reps: number; sessions: number; activeDays: number }

export function totalsOf(items: Item[]): Totals {
  const t: Totals = { minutes: 0, pages: 0, reps: 0, sessions: items.length, activeDays: 0 }
  const days = new Set<string>()
  for (const i of items) {
    t[i.unit] += i.amount
    days.add(i.date)
  }
  t.activeDays = days.size
  return t
}

export type Derived = {
  items: Item[]
  todayItems: Item[]
  /** minutes logged this week across minute-based types */
  weekMinutes: number
  todayMinutes: number
  streak: number
  days: Set<string>
  totals: Totals
}

export function derive(entries: Entry[], rules: Rules, now = new Date()): Derived {
  const types = new Map(rules.types.map((t) => [t.id, t]))
  const items: Item[] = entries
    .filter((e) => !e.quest)
    .map((e): Item => {
      const t = types.get(e.type) ?? fallbackType(e.type)
      return { ...e, label: t.label, unit: t.unit }
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.ts - a.ts)

  const today = dayKey(now)
  const weekStart = dayKey(startOfWeek(now))
  let weekMinutes = 0
  let todayMinutes = 0
  const todayItems: Item[] = []
  for (const it of items) {
    if (it.date === today) {
      todayItems.push(it)
      if (it.unit === 'minutes') todayMinutes += it.amount
    }
    if (it.date >= weekStart && it.date <= today && it.unit === 'minutes') weekMinutes += it.amount
  }
  const days = new Set(items.map((i) => i.date))
  return { items, todayItems, weekMinutes, todayMinutes, streak: computeStreak(days, now), days, totals: totalsOf(items) }
}

/** Items whose date falls in [from, to] (inclusive day keys). */
export const inRange = (items: Item[], from: string, to: string) => items.filter((i) => i.date >= from && i.date <= to)

/** % change, or null when there is no baseline. */
export function pctChange(cur: number, prev: number) {
  if (prev === 0) return cur > 0 ? null : 0
  return Math.round(((cur - prev) / prev) * 100)
}

export type Period = 'day' | 'week' | 'month' | 'year'

/** The current period up to today, and the same span of the previous period. */
export function periodRange(p: Period, now = new Date()) {
  const today = dayKey(now)
  if (p === 'day') return { from: today, to: today, prevFrom: addDays(today, -1), prevTo: addDays(today, -1), label: 'yesterday' }
  if (p === 'week') {
    const from = dayKey(startOfWeek(now))
    return { from, to: today, prevFrom: addDays(from, -7), prevTo: addDays(today, -7), label: 'last week' }
  }
  const y = now.getFullYear()
  const m = now.getMonth()
  if (p === 'month') {
    const from = dayKey(new Date(y, m, 1))
    const prev = new Date(y, m - 1, Math.min(now.getDate(), new Date(y, m, 0).getDate()))
    return { from, to: today, prevFrom: dayKey(new Date(y, m - 1, 1)), prevTo: dayKey(prev), label: 'last month' }
  }
  return { from: `${y}-01-01`, to: today, prevFrom: `${y - 1}-01-01`, prevTo: `${y - 1}${today.slice(4)}`, label: 'last year' }
}

/* ───────── One-time migration from the v1 "logs" format ───────── */
type LegacyLog = { kind: string; minutes: number; note?: string; ts: number; build: number; quest?: string; id: string; hash: string }

const LEGACY_MAP: [RegExp, string][] = [
  [/work-?out|run|gym|lift|train/, 'workout'],
  [/read|journal|book/, 'reading'],
  [/code|coding|deep|dev|design/, 'coding'],
  [/sale|outreach|call|pitch/, 'sales'],
]

/** v1 stored minutes-based "logs" and seeded fake sample history; sample data is dropped. */
export function migrateLegacy(prefix = 'life-os:') {
  const raw = localStorage.getItem(prefix + 'logs')
  if (raw === null) return
  const seeded = localStorage.getItem(prefix + 'seeded') !== null
  if (!seeded && localStorage.getItem(prefix + 'entries') === null) {
    try {
      const logs = (JSON.parse(raw) as LegacyLog[]).filter((l) => !l.quest)
      const entries: Entry[] = logs.map((l) => ({
        id: l.id,
        hash: l.hash,
        type: LEGACY_MAP.find(([re]) => re.test(l.kind))?.[1] ?? slug(l.kind),
        amount: l.minutes,
        note: l.note,
        date: dayKey(l.ts),
        ts: l.ts,
        build: l.build,
      }))
      localStorage.setItem(prefix + 'entries', JSON.stringify(entries))
    } catch {
      /* unreadable legacy data: start clean */
    }
  }
  localStorage.removeItem(prefix + 'logs')
  localStorage.removeItem(prefix + 'seeded')
  if (seeded) localStorage.setItem(prefix + 'build', '2')
}
