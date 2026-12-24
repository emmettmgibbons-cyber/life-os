import { useMemo } from 'react'
import { dayKey, today } from '../lib/format'
import { useLog } from '../lib/log'
import { useBook } from '../lib/store'
import { streakOf } from '../lib/streak'

export function useStreak() {
  const { activity } = useBook().book
  const { tries, calls } = useLog()
  const day = today()
  return useMemo(() => streakOf([...activity.map((a) => a.day), ...tries.map((t) => dayKey(t.at)), ...calls.map((c) => dayKey(c.at))], day), [activity, tries, calls, day])
}
