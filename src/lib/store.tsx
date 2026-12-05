import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useLocalStorage } from '../hooks/useLocalStorage'
import { DEFAULT_RULES, DEFAULT_TYPES, derive, fallbackType, migrateLegacy, slug, type ActivityType, type Derived, type Entry, type Item, type Rules } from './engine'
import { dayKey, tsFor } from './time'

export type { ActivityType, Entry, Item, Rules } from './engine'

export type Settings = {
  nightShift: boolean
  sound: boolean
  name: string
  sidebarCollapsed: boolean
  /** id of the dashboard notice the user closed (per day + type) */
  dismissedNotice: string
  /** hours of minute-based activity to aim for each month */
  monthlyGoalHours: number
}

const DEFAULT_SETTINGS: Settings = {
  nightShift: false,
  sound: true,
  name: 'Builder',
  sidebarCollapsed: false,
  dismissedNotice: '',
  monthlyGoalHours: 40,
}

export const VERSION_PREFIX = 'v1.4.'

export type NewEntry = { type: string; amount: number; note?: string; date?: string }
export type EntryPatch = Partial<Pick<Entry, 'type' | 'amount' | 'note' | 'date'>>
export type AddResult = { item: Item; streakExtended: boolean; streak: number }

export type ExportBlob = { app: 'life-os'; version: 3; exportedAt: string; entries: Entry[]; rules: Rules; build: number; settings: Settings }

type Store = Derived & {
  entries: Entry[]
  rules: Rules
  build: number
  settings: Settings
  typeById: (id: string) => ActivityType
  addEntry: (e: NewEntry) => AddResult
  updateEntry: (id: string, patch: EntryPatch) => Item | undefined
  deleteEntry: (id: string) => Entry | undefined
  restoreEntry: (e: Entry) => void
  upsertType: (t: ActivityType) => void
  removeType: (id: string) => boolean
  createType: (label: string, partial?: Partial<ActivityType>) => ActivityType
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

  const [rawEntries, setEntries] = useLocalStorage<Entry[]>('entries', [])
  const [rawRules, setRawRules] = useLocalStorage<Partial<Rules>>('rules', DEFAULT_RULES)
  const [build, setBuild] = useLocalStorage<number>('build', 2)
  const [rawSettings, setSettingsRaw] = useLocalStorage<Partial<Settings>>('settings', DEFAULT_SETTINGS)
  const settings = useMemo(() => ({ ...DEFAULT_SETTINGS, ...rawSettings }), [rawSettings])
  // v1.3 quest ticks were entries too; they are not activity
  const entries = useMemo(() => rawEntries.filter((e) => !e.quest), [rawEntries])

  // effective types: stored ones (only id/label/unit), built-ins guaranteed, plus any type an entry uses
  const rules = useMemo<Rules>(() => {
    const types: ActivityType[] = (rawRules.types ?? DEFAULT_TYPES).map(({ id, label, unit, builtin }) => ({ id, label, unit, builtin }))
    for (const d of DEFAULT_TYPES) if (!types.some((t) => t.id === d.id)) types.push(d)
    for (const e of entries) if (!types.some((t) => t.id === e.type)) types.push(fallbackType(e.type))
    return { types }
  }, [rawRules, entries])

  // re-derive "today"/"this week" when the clock rolls past midnight
  const [today, setToday] = useState(() => dayKey(Date.now()))
  useEffect(() => {
    const id = setInterval(() => setToday(dayKey(Date.now())), 60_000)
    return () => clearInterval(id)
  }, [])

  const derived = useMemo(() => derive(entries, rules), [entries, rules, today]) // eslint-disable-line react-hooks/exhaustive-deps
  const typeById = useCallback((id: string) => rules.types.find((t) => t.id === id) ?? fallbackType(id), [rules])

  const addEntry = useCallback(
    (input: NewEntry): AddResult => {
      const date = input.date ?? dayKey(Date.now())
      const entry: Entry = {
        id: `${Date.now().toString(36)}-${hex()}`,
        hash: hex(),
        type: input.type,
        amount: input.amount,
        note: input.note?.trim() || undefined,
        date,
        ts: tsFor(date),
        build: build + 1,
      }
      const next = [entry, ...entries]
      const after = derive(next, rules)
      setEntries(next)
      setBuild((b) => b + 1)
      return { item: after.items.find((i) => i.id === entry.id)!, streakExtended: after.streak > derived.streak, streak: after.streak }
    },
    [build, entries, rules, derived.streak, setEntries, setBuild],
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
      return derive(next, rules).items.find((i) => i.id === id)
    },
    [entries, rules, setEntries],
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

  const writeTypes = useCallback((types: ActivityType[]) => setRawRules({ types }), [setRawRules])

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

  const setSettings = useCallback((patch: Partial<Settings>) => setSettingsRaw((s) => ({ ...s, ...patch })), [setSettingsRaw])

  const exportData = useCallback(
    (): ExportBlob => ({ app: 'life-os', version: 3, exportedAt: new Date().toISOString(), entries, rules, build, settings }),
    [entries, rules, build, settings],
  )

  const importData = useCallback(
    (blob: ExportBlob) => {
      setEntries(blob.entries)
      setRawRules(blob.rules)
      setBuild(blob.build)
      if (blob.settings) setSettingsRaw(blob.settings)
    },
    [setEntries, setRawRules, setBuild, setSettingsRaw],
  )

  const wipe = useCallback(() => {
    setEntries([])
    setBuild(2)
  }, [setEntries, setBuild])

  const value: Store = {
    ...derived,
    entries,
    rules,
    build,
    settings,
    typeById,
    addEntry,
    updateEntry,
    deleteEntry,
    restoreEntry,
    upsertType,
    removeType,
    createType,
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
