/**
 * The XP engine. Pure functions only: entries + rules in, everything the UI shows out.
 * XP is never stored; it is recomputed from the current rules, so editing a rule
 * or an entry (amount, type, date) keeps every number consistent.
 */
import { inferSkill, levelFromXp, multiplierFor, SKILL_IDS, type LevelInfo, type Skill } from './progress'
import { addDays, computeStreak, dayKey, startOfWeek } from './time'

export type Unit = 'minutes' | 'pages' | 'reps'
export const UNITS: Unit[] = ['minutes', 'pages', 'reps']
export const UNIT_SHORT: Record<Unit, string> = { minutes: 'min', pages: 'pages', reps: 'reps' }
export const UNIT_ONE: Record<Unit, string> = { minutes: 'min', pages: 'page', reps: 'rep' }

export type ActivityType = {
  id: string
  label: string
  unit: Unit
  xpPerUnit: number
  skill: Skill
  builtin?: boolean
}

export type QuestRef = { id: string; title: string; bonus: number; skill: Skill }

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
  quest?: QuestRef
}

/** What the UI reads: an entry plus its computed XP. */
export type Item = Entry & {
  xp: number
  skill: Skill
  mult: number
  label: string
  unit: Unit | null
  rate: number
}

export type Rules = { types: ActivityType[]; streakMultiplier: boolean }

export const DEFAULT_TYPES: ActivityType[] = [
  { id: 'workout', label: 'Workout', unit: 'minutes', xpPerUnit: 1, skill: 'strength', builtin: true },
  { id: 'reading', label: 'Reading', unit: 'pages', xpPerUnit: 2, skill: 'mind', builtin: true },
  { id: 'coding', label: 'Coding', unit: 'minutes', xpPerUnit: 1, skill: 'code', builtin: true },
  { id: 'sales', label: 'Sales', unit: 'minutes', xpPerUnit: 1, skill: 'persuasion', builtin: true },
]
export const DEFAULT_RULES: Rules = { types: DEFAULT_TYPES, streakMultiplier: true }

export const slug = (s: string) =>
  s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32)

export function fallbackType(id: string): ActivityType {
  return { id, label: id, unit: 'minutes', xpPerUnit: 1, skill: inferSkill(id) }
}

export type SkillStat = LevelInfo & { id: Skill; xp: number }

export type Derived = {
  items: Item[]
  totalXp: number
  todayXp: number
  todayItems: Item[]
  /** minutes logged this week across minute-based types */
  weekMinutes: number
  streak: number
  player: LevelInfo
  skills: SkillStat[]
  days: Set<string>
}

export function derive(entries: Entry[], rules: Rules, now = new Date()): Derived {
  const types = new Map(rules.types.map((t) => [t.id, t]))

  // streak length ending on each active day: drives that day's multiplier
  const sortedDays = [...new Set(entries.map((e) => e.date))].sort()
  const streakAt = new Map<string, number>()
  let prev: string | null = null
  let run = 0
  for (const d of sortedDays) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1
    streakAt.set(d, run)
    prev = d
  }

  const items: Item[] = entries
    .map((e): Item => {
      if (e.quest) return { ...e, xp: e.quest.bonus, skill: e.quest.skill, mult: 1, label: 'Quest', unit: null, rate: 0 }
      const t = types.get(e.type) ?? fallbackType(e.type)
      const mult = rules.streakMultiplier ? multiplierFor(streakAt.get(e.date) ?? 1).x : 1
      return { ...e, xp: Math.round(e.amount * t.xpPerUnit * mult), skill: t.skill, mult, label: t.label, unit: t.unit, rate: t.xpPerUnit }
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.ts - a.ts)

  const today = dayKey(now)
  const weekStart = dayKey(startOfWeek(now))
  const skillXp: Record<Skill, number> = { strength: 0, mind: 0, code: 0, persuasion: 0 }
  let totalXp = 0
  let todayXp = 0
  let weekMinutes = 0
  const todayItems: Item[] = []
  for (const it of items) {
    totalXp += it.xp
    skillXp[it.skill] += it.xp
    if (it.date === today) {
      todayXp += it.xp
      todayItems.push(it)
    }
    if (it.date >= weekStart && it.date <= today && it.unit === 'minutes') weekMinutes += it.amount
  }

  const days = new Set(sortedDays)
  return {
    items,
    totalXp,
    todayXp,
    todayItems,
    weekMinutes,
    streak: computeStreak(days, now),
    player: levelFromXp(totalXp),
    skills: SKILL_IDS.map((id) => ({ id, xp: skillXp[id], ...levelFromXp(skillXp[id]) })),
    days,
  }
}

/* ───────── One-time migration from the v1 "logs" format ───────── */
type LegacyLog = { kind: string; minutes: number; xp: number; note?: string; ts: number; build: number; quest?: string; skill?: Skill; id: string; hash: string }

const LEGACY_MAP: [RegExp, string][] = [
  [/work-?out|run|gym|lift|train/, 'workout'],
  [/read|journal|book/, 'reading'],
  [/code|coding|deep|dev|design/, 'coding'],
  [/sale|outreach|call|pitch/, 'sales'],
]

/**
 * v1 stored minutes-based "logs" and seeded fake sample history on first run.
 * Sample data is dropped; anything else is converted to entries.
 */
export function migrateLegacy(prefix = 'life-os:') {
  const raw = localStorage.getItem(prefix + 'logs')
  if (raw === null) return
  const seeded = localStorage.getItem(prefix + 'seeded') !== null
  if (!seeded && localStorage.getItem(prefix + 'entries') === null) {
    try {
      const logs = JSON.parse(raw) as LegacyLog[]
      const entries: Entry[] = logs.map((l) => {
        const date = dayKey(l.ts)
        if (l.quest && l.kind === 'quest')
          return { id: l.id, hash: l.hash, type: 'quest', amount: 0, date, ts: l.ts, build: l.build, quest: { id: l.quest, title: l.note ?? 'Quest', bonus: l.xp, skill: l.skill ?? 'mind' } }
        const type = LEGACY_MAP.find(([re]) => re.test(l.kind))?.[1] ?? slug(l.kind)
        return { id: l.id, hash: l.hash, type, amount: l.minutes, note: l.note, date, ts: l.ts, build: l.build }
      })
      localStorage.setItem(prefix + 'entries', JSON.stringify(entries))
    } catch {
      /* unreadable legacy data: start clean */
    }
  }
  localStorage.removeItem(prefix + 'logs')
  localStorage.removeItem(prefix + 'seeded')
  if (seeded) localStorage.setItem(prefix + 'build', '2')
}
