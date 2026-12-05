import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useLocalStorage } from '../hooks/useLocalStorage'
import {
  DEFAULT_RULES,
  DEFAULT_TYPES,
  derive,
  fallbackType,
  generateQuests,
  migrateLegacy,
  slug,
  type ActivityType,
  type Derived,
  type Entry,
  type Item,
  type QuestMap,
  type QuestRef,
  type Rules,
} from './engine'
import { evaluateAchievements, type Achievement } from './achievements'
import { rankFor } from './progress'
import { dayKey, tsFor } from './time'

export type { ActivityType, Entry, Item, Rules } from './engine'

export type Settings = {
  nightShift: boolean
  sound: boolean
  name: string
  sidebarCollapsed: boolean
  /** id of the dashboard notice the user closed (per day + type) */
  dismissedNotice: string
}

const DEFAULT_SETTINGS: Settings = {
  nightShift: false,
  sound: true,
  name: 'Builder',
  sidebarCollapsed: false,
  dismissedNotice: '',
}

/** XP that fills the daily energy battery to 100%. */
export const DAILY_TARGET_XP = 240
export const VERSION_PREFIX = 'v1.3.'

export type NewEntry = { type: string; amount: number; note?: string; date?: string; quest?: QuestRef }
export type EntryPatch = Partial<Pick<Entry, 'type' | 'amount' | 'note' | 'date'>>

export type AddResult = {
  item: Item
  streakExtended: boolean
  streak: number
  levelUp: number | null
  rankUp: string | null
  skillUps: { id: string; level: number }[]
  questsCompleted: { title: string; bonus: number }[]
  unlocked: Achievement[]
}

export type ExportBlob = { app: 'life-os'; version: 2; exportedAt: string; entries: Entry[]; rules: Rules; build: number; settings: Settings; quests?: QuestMap }

type Store = Derived & {
  entries: Entry[]
  rules: Rules
  build: number
  settings: Settings
  achievements: Achievement[]
  typeById: (id: string) => ActivityType
  addEntry: (e: NewEntry) => AddResult
  updateEntry: (id: string, patch: EntryPatch) => Item | undefined
  deleteEntry: (id: string) => Entry | undefined
  restoreEntry: (e: Entry) => void
  upsertType: (t: ActivityType) => void
  removeType: (id: string) => boolean
  createType: (label: string, partial?: Partial<ActivityType>) => ActivityType
  setRules: (patch: Partial<Rules>) => void
  resetRules: () => void
  setSettings: (patch: Partial<Settings>) => void
  exportData: () => ExportBlob
  importData: (blob: ExportBlob) => void
  wipe: () => void
}

const Ctx = createContext<Store | null>(null)
const hex = () => Math.random().toString(16).slice(2, 9).padEnd(7, '0')

let migrated = false

export function StoreProvider({ children }: { children: ReactNode }) {
  // must run before the hooks below read localStorage
  if (!migrated) {
    migrated = true
    migrateLegacy()
  }

  const [entries, setEntries] = useLocalStorage<Entry[]>('entries', [])
  const [rawRules, setRawRules] = useLocalStorage<Partial<Rules>>('rules', DEFAULT_RULES)
  const [build, setBuild] = useLocalStorage<number>('build', 2)
  const [rawSettings, setSettingsRaw] = useLocalStorage<Partial<Settings>>('settings', DEFAULT_SETTINGS)
  const settings = useMemo(() => ({ ...DEFAULT_SETTINGS, ...rawSettings }), [rawSettings])
  const [storedQuests, setStoredQuests] = useLocalStorage<QuestMap>('quests', {})
  const [earnedAt, setEarnedAt] = useLocalStorage<Record<string, number>>('achievements', {})

  // effective rules: stored rules, built-ins guaranteed, and any type referenced by an entry but missing from the rules
  const rules = useMemo<Rules>(() => {
    const base = { ...DEFAULT_RULES, ...rawRules }
    const types = [...(base.types ?? DEFAULT_TYPES)]
    for (const d of DEFAULT_TYPES) if (!types.some((t) => t.id === d.id)) types.push(d)
    for (const e of entries) if (!e.quest && !types.some((t) => t.id === e.type)) types.push(fallbackType(e.type))
    return { ...base, types }
  }, [rawRules, entries])

  // re-derive "today"/"this week" when the clock rolls past midnight
  const [today, setToday] = useState(() => dayKey(Date.now()))
  useEffect(() => {
    const id = setInterval(() => setToday(dayKey(Date.now())), 60_000)
    return () => clearInterval(id)
  }, [])

  // today's quests are generated once (from history before today) and then kept for the day
  const quests = useMemo<QuestMap>(
    () => (storedQuests[today] ? storedQuests : { ...storedQuests, [today]: generateQuests(today, entries, rules) }),
    [storedQuests, today, entries, rules],
  )
  useEffect(() => {
    if (storedQuests[today]) return
    const keepFrom = new Date(Date.now() - 120 * 864e5).toISOString().slice(0, 10)
    setStoredQuests((m) => Object.fromEntries([...Object.entries(m).filter(([d]) => d >= keepFrom), [today, quests[today]]]))
  }, [storedQuests, today, quests, setStoredQuests])

  const derived = useMemo(() => derive(entries, rules, new Date(), quests), [entries, rules, today, quests]) // eslint-disable-line react-hooks/exhaustive-deps
  const achievements = useMemo(() => evaluateAchievements(derived, entries, rules, earnedAt), [derived, entries, rules, earnedAt])
  // remember when each badge was first earned
  useEffect(() => {
    const fresh = achievements.filter((a) => a.earned && !a.earnedAt)
    if (fresh.length) setEarnedAt((m) => ({ ...m, ...Object.fromEntries(fresh.map((a) => [a.id, Date.now()])) }))
  }, [achievements, setEarnedAt])

  const typeById = useCallback((id: string) => rules.types.find((t) => t.id === id) ?? fallbackType(id), [rules])

  const addEntry = useCallback(
    (input: NewEntry): AddResult => {
      const date = input.date ?? dayKey(Date.now())
      const entry: Entry = {
        id: `${Date.now().toString(36)}-${hex()}`,
        hash: hex(),
        type: input.quest ? 'quest' : input.type,
        amount: input.quest ? 0 : input.amount,
        note: input.note?.trim() || undefined,
        date,
        ts: tsFor(date),
        build: build + 1,
        quest: input.quest,
      }
      const next = [entry, ...entries]
      const after = derive(next, rules, new Date(), quests)
      const before = new Set(derived.items.filter((i) => i.synthetic).map((i) => i.id))
      const achAfter = evaluateAchievements(after, next, rules)
      setEntries(next)
      setBuild((b) => b + 1)

      const levelUp = after.player.level > derived.player.level ? after.player.level : null
      const rankBefore = rankFor(derived.player.level).title
      const rankAfter = rankFor(after.player.level).title
      return {
        item: after.items.find((i) => i.id === entry.id)!,
        streakExtended: after.streak > derived.streak,
        streak: after.streak,
        levelUp,
        rankUp: rankAfter !== rankBefore ? rankAfter : null,
        skillUps: after.skills.filter((s, i) => s.level > derived.skills[i].level).map((s) => ({ id: s.id, level: s.level })),
        questsCompleted: after.items.filter((i) => i.synthetic && !before.has(i.id)).map((i) => ({ title: i.quest!.title, bonus: i.xp })),
        unlocked: achAfter.filter((a, i) => a.earned && !achievements[i].earned),
      }
    },
    [build, entries, rules, derived, quests, achievements, setEntries, setBuild],
  )

  const updateEntry = useCallback(
    (id: string, patch: EntryPatch) => {
      const next = entries.map((e) => {
        if (e.id !== id) return e
        const merged = { ...e, ...patch, note: patch.note !== undefined ? patch.note.trim() || undefined : e.note }
        if (patch.date && patch.date !== e.date) merged.ts = tsFor(patch.date, e.ts)
        return merged
      })
      setEntries(next)
      return derive(next, rules, new Date(), quests).items.find((i) => i.id === id)
    },
    [entries, rules, quests, setEntries],
  )

  const deleteEntry = useCallback(
    (id: string) => {
      const found = entries.find((e) => e.id === id)
      setEntries((es) => es.filter((e) => e.id !== id))
      return found
    },
    [entries, setEntries],
  )

  const restoreEntry = useCallback((e: Entry) => setEntries((es) => (es.some((x) => x.id === e.id) ? es : [e, ...es])), [setEntries])

  const writeTypes = useCallback((types: ActivityType[]) => setRawRules((r) => ({ ...DEFAULT_RULES, ...r, types })), [setRawRules])

  const upsertType = useCallback(
    (t: ActivityType) => writeTypes(rules.types.some((x) => x.id === t.id) ? rules.types.map((x) => (x.id === t.id ? t : x)) : [...rules.types, t]),
    [rules, writeTypes],
  )

  const removeType = useCallback(
    (id: string) => {
      const t = rules.types.find((x) => x.id === id)
      if (!t || t.builtin || entries.some((e) => e.type === id)) return false
      writeTypes(rules.types.filter((x) => x.id !== id))
      return true
    },
    [rules, entries, writeTypes],
  )

  const createType = useCallback(
    (label: string, partial: Partial<ActivityType> = {}) => {
      let id = slug(label) || 'activity'
      for (let n = 2; rules.types.some((t) => t.id === id); n++) id = `${slug(label)}-${n}`
      const t: ActivityType = { ...fallbackType(id), label: label.trim(), ...partial, id, builtin: false }
      writeTypes([...rules.types, t])
      return t
    },
    [rules, writeTypes],
  )

  const setRules = useCallback((patch: Partial<Rules>) => setRawRules((r) => ({ ...DEFAULT_RULES, ...r, ...patch })), [setRawRules])
  const resetRules = useCallback(
    () => writeTypes([...DEFAULT_TYPES, ...rules.types.filter((t) => !t.builtin)]),
    [rules, writeTypes],
  )

  const setSettings = useCallback((patch: Partial<Settings>) => setSettingsRaw((s) => ({ ...s, ...patch })), [setSettingsRaw])

  const exportData = useCallback(
    (): ExportBlob => ({ app: 'life-os', version: 2, exportedAt: new Date().toISOString(), entries, rules, build, settings, quests: storedQuests }),
    [entries, rules, build, settings, storedQuests],
  )

  const importData = useCallback(
    (blob: ExportBlob) => {
      setEntries(blob.entries)
      setRawRules(blob.rules)
      setBuild(blob.build)
      if (blob.settings) setSettingsRaw(blob.settings)
      setStoredQuests(blob.quests ?? {})
    },
    [setEntries, setRawRules, setBuild, setSettingsRaw, setStoredQuests],
  )

  const wipe = useCallback(() => {
    setEntries([])
    setBuild(2)
    setStoredQuests({})
    setEarnedAt({})
  }, [setEntries, setBuild, setStoredQuests, setEarnedAt])

  const value: Store = {
    ...derived,
    entries,
    rules,
    build,
    settings,
    achievements,
    typeById,
    addEntry,
    updateEntry,
    deleteEntry,
    restoreEntry,
    upsertType,
    removeType,
    createType,
    setRules,
    resetRules,
    setSettings,
    exportData,
    importData,
    wipe,
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useStore() {
  const s = useContext(Ctx)
  if (!s) throw new Error('useStore outside StoreProvider')
  return s
}
