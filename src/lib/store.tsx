import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useLocalStorage } from '../hooks/useLocalStorage'
import { computeStreak, dayKey, startOfWeek } from './time'

export type LogEntry = {
  id: string
  /** short git-style hash for display */
  hash: string
  kind: string
  minutes: number
  xp: number
  note?: string
  ts: number
  build: number
}

type Settings = { nightShift: boolean; sound: boolean }

export const XP_PER_LEVEL = 1000
/** XP that fills the daily energy battery to 100%. */
export const DAILY_TARGET_XP = 240
export const VERSION_PREFIX = 'v1.3.'

type AddResult = { entry: LogEntry; streakExtended: boolean; streak: number; levelUp: number | null }

type Store = {
  logs: LogEntry[]
  build: number
  settings: Settings
  totalXp: number
  todayXp: number
  todayLogs: LogEntry[]
  weekMinutes: number
  /** XP per day Mon..Sun for the current week */
  weekByDay: number[]
  streak: number
  level: number
  addLog: (kind: string, minutes: number, note?: string) => AddResult
  removeLog: (id: string) => LogEntry | undefined
  setSettings: (patch: Partial<Settings>) => void
}

const Ctx = createContext<Store | null>(null)

const hex = () => Math.random().toString(16).slice(2, 9).padEnd(7, '0')

export function StoreProvider({ children }: { children: ReactNode }) {
  const [logs, setLogs] = useLocalStorage<LogEntry[]>('logs', [])
  const [build, setBuild] = useLocalStorage<number>('build', 2)
  const [settings, setSettingsRaw] = useLocalStorage<Settings>('settings', { nightShift: false, sound: true })

  // re-derive "today"/"this week" when the clock rolls past midnight
  const [today, setToday] = useState(() => dayKey(Date.now()))
  useEffect(() => {
    const id = setInterval(() => setToday(dayKey(Date.now())), 60_000)
    return () => clearInterval(id)
  }, [])

  const derived = useMemo(() => {
    const now = new Date()
    const weekStart = startOfWeek(now).getTime()
    const days = new Set<string>()
    const weekByDay = [0, 0, 0, 0, 0, 0, 0]
    let totalXp = 0
    let todayXp = 0
    let weekMinutes = 0
    const todayLogs: LogEntry[] = []
    for (const l of logs) {
      const k = dayKey(l.ts)
      days.add(k)
      totalXp += l.xp
      if (k === today) {
        todayXp += l.xp
        todayLogs.push(l)
      }
      if (l.ts >= weekStart) {
        weekMinutes += l.minutes
        weekByDay[(new Date(l.ts).getDay() + 6) % 7] += l.xp
      }
    }
    return {
      days,
      totalXp,
      todayXp,
      todayLogs,
      weekMinutes,
      weekByDay,
      streak: computeStreak(days, now),
      level: Math.floor(totalXp / XP_PER_LEVEL) + 1,
    }
  }, [logs, today])

  const addLog = useCallback(
    (kind: string, minutes: number, note?: string): AddResult => {
      const ts = Date.now()
      const entry: LogEntry = {
        id: `${ts.toString(36)}-${hex()}`,
        hash: hex(),
        kind,
        minutes,
        xp: minutes,
        note: note?.trim() || undefined,
        ts,
        build: build + 1,
      }
      setLogs((l) => [entry, ...l])
      setBuild((b) => b + 1)

      const hadToday = derived.days.has(dayKey(ts))
      const nextDays = new Set(derived.days).add(dayKey(ts))
      const nextLevel = Math.floor((derived.totalXp + entry.xp) / XP_PER_LEVEL) + 1
      return {
        entry,
        streakExtended: !hadToday,
        streak: computeStreak(nextDays),
        levelUp: nextLevel > derived.level ? nextLevel : null,
      }
    },
    [build, derived, setBuild, setLogs],
  )

  const removeLog = useCallback(
    (id: string) => {
      const found = logs.find((l) => l.id === id)
      setLogs((l) => l.filter((x) => x.id !== id))
      return found
    },
    [logs, setLogs],
  )

  const setSettings = useCallback(
    (patch: Partial<Settings>) => setSettingsRaw((s) => ({ ...s, ...patch })),
    [setSettingsRaw],
  )

  const value: Store = { logs, build, settings, ...derived, addLog, removeLog, setSettings }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useStore() {
  const s = useContext(Ctx)
  if (!s) throw new Error('useStore outside StoreProvider')
  return s
}
