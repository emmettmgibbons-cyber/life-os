import type { LogEntry } from './store'
import { dayKey, startOfWeek } from './time'

const DAY = 86_400_000

export type Period = 'day' | 'week' | 'month' | 'year'
export const PERIOD_PREV_LABEL: Record<Period, string> = {
  day: 'yesterday',
  week: 'last week',
  month: 'last month',
  year: 'last year',
}

function startOf(period: Period, d: Date) {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  if (period === 'week') return startOfWeek(x)
  if (period === 'month') x.setDate(1)
  if (period === 'year') x.setMonth(0, 1)
  return x
}

function shift(period: Period, d: Date, n: number) {
  const x = new Date(d)
  if (period === 'day') x.setDate(x.getDate() + n)
  if (period === 'week') x.setDate(x.getDate() + 7 * n)
  if (period === 'month') x.setMonth(x.getMonth() + n)
  if (period === 'year') x.setFullYear(x.getFullYear() + n)
  return x
}

export type Summary = { xp: number; minutes: number; commits: number; activeDays: number; consistency: number }

function summarize(logs: LogEntry[], from: number, to: number): Summary {
  let xp = 0
  let minutes = 0
  let commits = 0
  const days = new Set<string>()
  for (const l of logs) {
    if (l.ts < from || l.ts >= to) continue
    xp += l.xp
    minutes += l.minutes
    commits++
    days.add(dayKey(l.ts))
  }
  const span = Math.max(1, Math.ceil((to - from) / DAY))
  return { xp, minutes, commits, activeDays: days.size, consistency: Math.round((days.size / span) * 100) }
}

/** This period so far vs the same elapsed slice of the previous period. */
export function comparePeriod(logs: LogEntry[], period: Period, now = new Date()) {
  const start = startOf(period, now)
  const prevStart = shift(period, start, -1)
  const elapsed = now.getTime() - start.getTime()
  const prevEnd = Math.min(start.getTime(), prevStart.getTime() + elapsed)
  return {
    current: summarize(logs, start.getTime(), now.getTime() + 1),
    previous: summarize(logs, prevStart.getTime(), prevEnd + 1),
    start,
  }
}

/** % change, or null when there is no baseline. */
export function pctChange(cur: number, prev: number) {
  if (prev === 0) return cur > 0 ? null : 0
  return Math.round(((cur - prev) / prev) * 100)
}

export type SeriesPoint = { ts: number; value: number }

export function dailySeries(logs: LogEntry[], days: number, now = new Date()): SeriesPoint[] {
  const byDay = new Map<string, number>()
  for (const l of logs) byDay.set(dayKey(l.ts), (byDay.get(dayKey(l.ts)) ?? 0) + l.xp)
  const end = new Date(now)
  end.setHours(0, 0, 0, 0)
  return Array.from({ length: days }, (_, i) => {
    const d = new Date(end)
    d.setDate(d.getDate() - (days - 1 - i))
    return { ts: d.getTime(), value: byDay.get(dayKey(d)) ?? 0 }
  })
}

export function weeklySeries(logs: LogEntry[], weeks: number, now = new Date()): SeriesPoint[] {
  const thisWeek = startOfWeek(now)
  const byWeek = new Map<number, number>()
  for (const l of logs) {
    const w = startOfWeek(new Date(l.ts)).getTime()
    byWeek.set(w, (byWeek.get(w) ?? 0) + l.xp)
  }
  return Array.from({ length: weeks }, (_, i) => {
    const d = new Date(thisWeek)
    d.setDate(d.getDate() - 7 * (weeks - 1 - i))
    return { ts: d.getTime(), value: byWeek.get(d.getTime()) ?? 0 }
  })
}

/** Minutes logged per hour of day (0–23). */
export function hourHistogram(logs: LogEntry[], since = 0) {
  const h = Array<number>(24).fill(0)
  for (const l of logs) if (l.ts >= since) h[new Date(l.ts).getHours()] += l.minutes
  return h
}

export function kindBreakdown(logs: LogEntry[], since = 0) {
  const m = new Map<string, { kind: string; xp: number; count: number }>()
  for (const l of logs) {
    if (l.ts < since) continue
    const e = m.get(l.kind) ?? { kind: l.kind, xp: 0, count: 0 }
    e.xp += l.xp
    e.count++
    m.set(l.kind, e)
  }
  return [...m.values()].sort((a, b) => b.xp - a.xp)
}

const hex = () => Math.random().toString(16).slice(2, 9).padEnd(7, '0')

/** ~10 weeks of plausible late-night-heavy history, for checking the UI. */
export function sampleLogs(days = 75, now = new Date()): LogEntry[] {
  const kinds: [string, number, number, string[]][] = [
    ['deep-work', 45, 150, ['api refactor', 'pricing page', 'onboarding flow', '']],
    ['workout', 30, 75, ['legs', 'push', '5k run', '']],
    ['sales', 30, 90, ['3 demos', 'closed acme', 'follow-ups', '']],
    ['reading', 15, 45, ['', 'high output mgmt']],
    ['outreach', 20, 60, ['cold emails', 'linkedin', '']],
    ['design', 30, 90, ['dashboard v2', 'logo pass', '']],
    ['journal', 10, 25, ['', 'weekly review']],
    ['run', 25, 50, ['5k', 'intervals', '']],
  ]
  const hours = [9, 10, 11, 14, 16, 19, 21, 22, 22, 23, 23, 0, 1]
  const out: Omit<LogEntry, 'build'>[] = []
  for (let d = days; d >= 0; d--) {
    if (d > 9 && Math.random() > 0.8) continue
    const n = 1 + Math.floor(Math.random() * 3)
    for (let i = 0; i < n; i++) {
      const [kind, lo, hi, notes] = kinds[Math.floor(Math.random() * kinds.length)]
      const date = new Date(now)
      date.setDate(date.getDate() - d)
      date.setHours(hours[Math.floor(Math.random() * hours.length)], Math.floor(Math.random() * 60), 0, 0)
      if (date > now) date.setTime(now.getTime() - (i + 1) * 3_600_000 * Math.random())
      const minutes = Math.round((lo + Math.random() * (hi - lo)) / 5) * 5
      out.push({
        id: `${date.getTime().toString(36)}-${hex()}`,
        hash: hex(),
        kind,
        minutes,
        xp: minutes,
        note: notes[Math.floor(Math.random() * notes.length)] || undefined,
        ts: date.getTime(),
      })
    }
  }
  // past quest clears (not today: those are yours to tick)
  for (let d = 1; d <= 14; d++) {
    const date = new Date(now)
    date.setDate(date.getDate() - d)
    const n = Math.floor(Math.random() * 4)
    for (let i = 0; i < n; i++) {
      date.setHours(20 + i, 30, 0, 0)
      const [skill, title, bonus] = (
        [['strength', 'Train for 45 minutes', 50], ['mind', 'Read 20 pages', 30], ['code', 'Ship one pull request', 60], ['persuasion', 'Send 10 outreach messages', 40]] as const
      )[(d + i) % 4]
      out.push({ id: `${date.getTime().toString(36)}-${hex()}`, hash: hex(), kind: 'quest', minutes: 0, xp: bonus, note: title, ts: date.getTime(), skill, quest: `sample-${d}-${i}` })
    }
  }
  out.sort((a, b) => a.ts - b.ts)
  return out.map((l, i) => ({ ...l, build: 3 + i })).reverse()
}
